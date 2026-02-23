const Order = require('../models/Order');
const Trade = require('../models/Trade');
const Position = require('../models/Position');
const User = require('../models/User');

class MatchingEngine {
    constructor() {
        this.orderBooks = {}; // { symbol: { bids: [], asks: [] } }
        this.events = null; // Will be set to socket.io instance
    }

    setEventEmitter(emitter) {
        this.events = emitter;
    }

    getOrderBook(symbol) {
        if (!this.orderBooks[symbol]) {
            this.orderBooks[symbol] = { bids: [], asks: [] };
        }
        return this.orderBooks[symbol];
    }

    async addOrder(orderData) {
        const { symbol, side, type, price, quantity, userId, isBot = false } = orderData;

        let order;
        if (isBot) {
            // Bots don't always need to be in the DB for performance, but for this sim we'll use simple objects
            order = {
                _id: 'bot_' + Math.random().toString(36).substr(2, 9),
                userId: userId || 'bot_system',
                symbol,
                side,
                type,
                price: type === 'limit' ? price : null,
                quantity,
                filledQuantity: 0,
                status: 'pending',
                createdAt: new Date(),
                isBot: true,
                save: async () => { } // Mock save for bots
            };
        } else {
            order = new Order({
                userId,
                symbol,
                side,
                type,
                price: type === 'limit' ? price : null,
                quantity,
                status: 'pending'
            });
            await order.save();
        }

        if (type === 'market') {
            await this.matchMarketOrder(order);
        } else {
            const book = this.getOrderBook(symbol);
            if (side === 'buy') {
                book.bids.push(order);
                book.bids.sort((a, b) => b.price - a.price || a.createdAt - b.createdAt);
            } else {
                book.asks.push(order);
                book.asks.sort((a, b) => a.price - b.price || a.createdAt - b.createdAt);
            }
            await this.matchLimitOrders(symbol);
        }

        this.broadcastOrderBook(symbol);
        return order;
    }

    async cancelOrder(symbol, orderId, side) {
        const book = this.getOrderBook(symbol);
        const list = side === 'buy' ? book.bids : book.asks;
        const index = list.findIndex(o => o._id.toString() === orderId.toString());

        if (index !== -1) {
            const order = list[index];
            list.splice(index, 1);
            if (!order.isBot) {
                await Order.findByIdAndUpdate(orderId, { status: 'cancelled' });
            }
            this.broadcastOrderBook(symbol);
            return true;
        }
        return false;
    }

    async matchMarketOrder(order) {
        const book = this.getOrderBook(order.symbol);
        const targets = order.side === 'buy' ? book.asks : book.bids;

        let remaining = order.quantity - order.filledQuantity;

        while (remaining > 0 && targets.length > 0) {
            const best = targets[0];
            const matchQty = Math.min(remaining, best.quantity - best.filledQuantity);
            const matchPrice = best.price;

            await this.executeTrade(order.side === 'buy' ? order : best, order.side === 'sell' ? order : best, matchQty, matchPrice);

            remaining -= matchQty;
            if (best.filledQuantity >= best.quantity) {
                targets.shift();
            }
        }

        if (remaining > 0) {
            order.status = order.filledQuantity > 0 ? 'partially_filled' : 'cancelled';
        } else {
            order.status = 'filled';
        }

        if (!order.isBot) {
            await Order.findByIdAndUpdate(order._id, { status: order.status, filledQuantity: order.filledQuantity });
        }
    }

    async matchLimitOrders(symbol) {
        const book = this.getOrderBook(symbol);

        while (book.bids.length > 0 && book.asks.length > 0) {
            const bestBid = book.bids[0];
            const bestAsk = book.asks[0];

            if (bestBid.price >= bestAsk.price) {
                // Time priority: older order determines price
                const matchPrice = bestAsk.createdAt < bestBid.createdAt ? bestAsk.price : bestBid.price;
                const matchQty = Math.min(
                    bestBid.quantity - bestBid.filledQuantity,
                    bestAsk.quantity - bestAsk.filledQuantity
                );

                await this.executeTrade(bestBid, bestAsk, matchQty, matchPrice);

                if (bestBid.filledQuantity >= bestBid.quantity) {
                    bestBid.status = 'filled';
                    book.bids.shift();
                } else {
                    bestBid.status = 'partially_filled';
                }

                if (bestAsk.filledQuantity >= bestAsk.quantity) {
                    bestAsk.status = 'filled';
                    book.asks.shift();
                } else {
                    bestAsk.status = 'partially_filled';
                }
            } else {
                break;
            }
        }
    }

    async executeTrade(buyOrder, sellOrder, quantity, price) {
        buyOrder.filledQuantity += quantity;
        sellOrder.filledQuantity += quantity;

        // Save order progress if not bots
        if (!buyOrder.isBot) await Order.findByIdAndUpdate(buyOrder._id, { filledQuantity: buyOrder.filledQuantity, status: buyOrder.filledQuantity >= buyOrder.quantity ? 'filled' : 'partially_filled' });
        if (!sellOrder.isBot) await Order.findByIdAndUpdate(sellOrder._id, { filledQuantity: sellOrder.filledQuantity, status: sellOrder.filledQuantity >= sellOrder.quantity ? 'filled' : 'partially_filled' });

        const trade = new Trade({
            symbol: buyOrder.symbol,
            price,
            quantity,
            buyerId: buyOrder.userId,
            sellerId: sellOrder.userId,
            buyerOrderId: buyOrder.isBot ? null : buyOrder._id,
            sellerOrderId: sellOrder.isBot ? null : sellOrder._id
        });

        // Only save trade if at least one participant is a real user (or always save for history)
        await trade.save();

        // Update Financials
        await this.updateFinancials(buyOrder.userId, sellOrder.userId, buyOrder.symbol, quantity, price);

        if (this.events) {
            this.events.emit('trade', trade);
            this.events.emit('ticker', { symbol: buyOrder.symbol, price });
        }
    }

    async updateFinancials(buyerId, sellerId, symbol, quantity, price) {
        const cost = quantity * price;

        // Update Buyer (if not bot)
        if (buyerId && !buyerId.toString().startsWith('bot_')) {
            await User.findByIdAndUpdate(buyerId, { $inc: { balance: -cost } });
            let buyerPos = await Position.findOne({ userId: buyerId, symbol });
            if (!buyerPos) {
                buyerPos = new Position({ userId: buyerId, symbol, quantity: 0, averagePrice: 0 });
            }
            const newBuyerQty = buyerPos.quantity + quantity;
            const newBuyerAvgPrice = newBuyerQty !== 0 ? (buyerPos.quantity * buyerPos.averagePrice + cost) / newBuyerQty : 0;
            buyerPos.quantity = newBuyerQty;
            buyerPos.averagePrice = newBuyerAvgPrice;
            await buyerPos.save();
        }

        // Update Seller (if not bot)
        if (sellerId && !sellerId.toString().startsWith('bot_')) {
            await User.findByIdAndUpdate(sellerId, { $inc: { balance: cost } });
            let sellerPos = await Position.findOne({ userId: sellerId, symbol });
            if (!sellerPos) {
                sellerPos = new Position({ userId: sellerId, symbol, quantity: 0, averagePrice: 0 });
            }
            // For selling, we just reduce quantity. PnL is usually calculated on sale.
            sellerPos.quantity -= quantity;
            await sellerPos.save();
        }
    }

    broadcastOrderBook(symbol) {
        if (this.events) {
            const book = this.getOrderBook(symbol);
            // Group by price for depth chart
            const bids = this.aggregateLevels(book.bids);
            const asks = this.aggregateLevels(book.asks);

            this.events.emit('orderbook', {
                symbol,
                bids: bids.slice(0, 20),
                asks: asks.slice(0, 20)
            });
        }
    }

    aggregateLevels(orders) {
        const levels = {};
        for (const o of orders) {
            const price = o.price;
            const qty = o.quantity - o.filledQuantity;
            if (qty <= 0) continue;
            levels[price] = (levels[price] || 0) + qty;
        }
        return Object.entries(levels)
            .map(([price, quantity]) => ({ price: parseFloat(price), quantity }))
            .sort((a, b) => b.price - a.price); // Descending for bids, but we sort asks elsewhere
    }
}

module.exports = new MatchingEngine();
