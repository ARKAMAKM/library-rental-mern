const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

const rentalFeePerBook = () => Number(process.env.RENTAL_FEE_PER_BOOK || 150);
const rentalDays = () => Number(process.env.RENTAL_DAYS || 14);
const currency = () => process.env.CURRENCY || 'LKR';

const MAX_QTY_PER_ITEM = 5;

module.exports = { CATEGORIES, FORMATS, rentalFeePerBook, rentalDays, currency, MAX_QTY_PER_ITEM };
