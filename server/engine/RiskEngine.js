const User = require('../models/User');
const Position = require('../models/Position');
const MatchingEngine = require('./MatchingEngine');

class RiskEngine {
    constructor() {
        this.leverage = 10; // 10x leverage
        this.maintenanceMargin = 0.05; // 5% maintenance margin
    }

    async checkRisk(userId, currentPrices) {
        const user = await User.findById(userId);
        if (!user) return null;

        const positions = await Position.find({ userId });

        let totalPositionValue = 0;
        let unrealizedPnL = 0;

        // Calculate Unrealized PnL
        for (const pos of positions) {
            const currentPrice = currentPrices[pos.symbol] || pos.averagePrice;
            const value = Math.abs(pos.quantity) * currentPrice;
            totalPositionValue += value;

            // PnL = (Current Price - Avg Entry Price) * Quantity
            // If Long (Qty > 0): Price up = Profit
            // If Short (Qty < 0): Price down = Profit (Qty is negative, so (LowerPrice - HigherEntry) * NegQty = PosResult)
            const pnl = (currentPrice - pos.averagePrice) * pos.quantity;
            unrealizedPnL += pnl;
        }

        const equity = user.balance + unrealizedPnL;
        // Margin Ratio = Equity / Total Position Value
        const marginRatio = totalPositionValue > 0 ? equity / totalPositionValue : 1;

        return {
            equity,
            balance: user.balance, // Realized PnL is already baked into balance
            marginRatio,
            totalPositionValue,
            unrealizedPnL,
            isLiquidatable: marginRatio < this.maintenanceMargin && totalPositionValue > 0
        };
    }

    async checkAndEmitRisk(userId, currentPrices, emitter) {
        const risk = await this.checkRisk(userId, currentPrices);
        if (risk && emitter) {
            emitter.to(userId.toString()).emit('riskUpdate', risk);
            if (risk.isLiquidatable) {
                console.log(`Immediate liquidation for user ${userId} due to low margin ratio: ${risk.marginRatio}`);
                await this.liquidateUser(userId, emitter);
            }
        }
        return risk;
    }

    async processLiquidations(currentPrices, emitter) {
        const users = await User.find();
        for (const user of users) {
            // Skip bots
            if (user._id.toString().startsWith('bot_')) continue;

            const risk = await this.checkRisk(user._id, currentPrices);
            if (risk && risk.isLiquidatable) {
                console.log(`Liquidating user ${user.username} due to low margin ratio: ${risk.marginRatio}`);
                await this.liquidateUser(user._id, emitter);
            }
        }
    }

    async liquidateUser(userId, emitter) {
        // Close all positions at market price
        const positions = await Position.find({ userId });

        for (const pos of positions) {
            if (pos.quantity === 0) continue;

            const side = pos.quantity > 0 ? 'sell' : 'buy';
            const qty = Math.abs(pos.quantity);

            // Place a market order to close position
            await MatchingEngine.addOrder({
                symbol: pos.symbol,
                side,
                type: 'market',
                quantity: qty,
                userId: userId,
                isBot: false // Ensuring it's processed as a real user order for financial updates
            });
        }

        if (emitter) {
            emitter.to(userId.toString()).emit('liquidation', {
                userId,
                message: 'Your account has been liquidated due to low margin ratio. All positions have been closed at market price.'
            });
        }
    }
}

module.exports = new RiskEngine();
