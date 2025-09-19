import express from 'express';
import { 
  getDashboardMetrics, 
  getOrdersByDate, 
  getTopCustomers, 
  getAnalyticsData,
  getProductAnalytics,
  getOrders
} from '../controllers/dashboardController.js';
import { checkDatabaseConnection } from '../middleware/databaseCheck.js';
import { errorHandler } from '../middleware/errorHandler.js';

const router = express.Router();

// Middleware to validate shop_domain parameter
const validateShopDomain = (req, res, next) => {
  const { shop_domain } = req.query;
  
  console.log('Validating shop_domain:', {
    receivedValue: shop_domain,
    query: req.query,
    path: req.path
  });

  if (!shop_domain) {
    console.log('Missing shop_domain parameter');
    return res.status(400).json({
      error: 'shop_domain is required',
      receivedParams: req.query
    });
  }

  // Add validated shop_domain to request
  req.validatedShopDomain = shop_domain;
  next();
};

// Add database connection check middleware to all routes
router.use(checkDatabaseConnection);

// Add shop_domain validation to all routes
router.use(validateShopDomain);

// Import customers controller
import { getCustomers } from '../controllers/customerController.js';

// Main dashboard endpoints
router.get('/metrics', getDashboardMetrics);
router.get('/products', getProductAnalytics);
router.get('/orders', getOrders);
router.get('/customers', getCustomers);

// Additional analytics endpoints
router.get('/customers/top', getTopCustomers);
router.get('/orders/date-range', getOrdersByDate);
router.get('/products/analytics', getProductAnalytics);

export default router;



