import supabase from '../config/db.js';

// Get dashboard metrics (total customers, orders, revenue)
export async function getDashboardMetrics(req, res) {
  try {
    console.log('getDashboardMetrics - Request details:', {
      query: req.query,
      headers: req.headers,
      path: req.path,
      method: req.method
    });

    const { shop_domain } = req.query;
    
    if (!shop_domain) {
      console.log('Missing shop_domain parameter');
      return res.status(400).json({ 
        error: 'shop_domain is required',
        receivedQuery: req.query
      });
    }
    
    console.log('Attempting database queries for shop_domain:', shop_domain);

    // First verify database connection
    try {
      const { data: testData, error: testError } = await supabase
        .from('customers')
        .select('customer_id')
        .limit(1);

      if (testError) {
        console.error('Database connection test failed:', testError);
        return res.status(500).json({
          error: 'Database connection failed',
          details: testError.message,
          code: testError.code
        });
      }
      console.log('Database connection verified');
    } catch (dbError) {
      console.error('Database connection test threw error:', dbError);
      return res.status(500).json({
        error: 'Database connection failed',
        details: dbError.message
      });
    }

    // Get total customers
    const { count: totalCustomers, error: customersError } = await supabase
      .from('customers')
      .select('*', { count: 'exact', head: true })
      .eq('shop_domain', shop_domain);

    if (customersError) {
      console.error('Error fetching customers count:', customersError);
      return res.status(500).json({
        error: 'Failed to fetch customer count',
        details: customersError.message
      });
    }

    // Get total orders and revenue
    const { data: ordersData, error: ordersError } = await supabase
      .from('orders')
      .select('total_price')
      .eq('shop_domain', shop_domain);

    if (ordersError) {
      console.error('Error fetching orders:', ordersError);
    }

    const totalOrders = ordersData?.length || 0;
    const totalRevenue = ordersData?.reduce((sum, order) => {
      const price = parseFloat(order.total_price) || 0;
      return sum + price;
    }, 0) || 0;

    // Calculate revenue growth (mock calculation - you can implement proper logic)
    const revenueGrowth = totalRevenue > 0 ? Math.random() * 20 - 5 : 0; // Random between -5% and 15%

    res.json({
      totalCustomers: totalCustomers || 0,
      totalOrders,
      totalRevenue,
      revenueGrowth: parseFloat(revenueGrowth.toFixed(1))
    });
  } catch (error) {
    console.error('Dashboard metrics error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard metrics' });
  }
}

// Get orders by date for chart
export async function getOrdersByDate(req, res) {
  try {
    console.log('Received query parameters:', req.query);
    const { shop_domain, start_date, end_date } = req.query;
    
    // Log received parameters
    console.log('Parsed parameters:', {
      shop_domain,
      start_date,
      end_date
    });
    
    // Log all request details
    console.log('Request details:', {
      query: req.query,
      headers: req.headers,
      path: req.path,
      method: req.method
    });

    if (!shop_domain || !start_date || !end_date) {
      const missingParams = [];
      if (!shop_domain) missingParams.push('shop_domain');
      if (!start_date) missingParams.push('start_date');
      if (!end_date) missingParams.push('end_date');
      
      console.log('Missing required parameters:', {
        received: {
          shop_domain,
          start_date,
          end_date
        },
        missing: missingParams
      });
      
      return res.status(400).json({ 
        error: 'Missing required parameters', 
        missingParams,
        received: {
          shop_domain,
          start_date,
          end_date
        }
      });
    }

    // Validate date format and values
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    console.log('Parsed dates:', {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString()
    });

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      console.log('Invalid date format:', {
        startDateValid: !isNaN(startDate.getTime()),
        endDateValid: !isNaN(endDate.getTime())
      });
      return res.status(400).json({ 
        error: 'Invalid date format. Please use YYYY-MM-DD format.',
        invalidDates: {
          start_date: isNaN(startDate.getTime()),
          end_date: isNaN(endDate.getTime())
        }
      });
    }

    if (startDate > endDate) {
      console.log('Date range invalid:', {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });
      return res.status(400).json({ 
        error: 'Start date cannot be after end date',
        dates: {
          start_date,
          end_date
        }
      });
    }

    console.log('Executing Supabase query with params:', {
      shop_domain,
      start_date,
      end_date
    });

    const { data: ordersData, error } = await supabase
      .from('orders')
      .select('created_at, total_price')
      .eq('shop_domain', shop_domain)
      .gte('created_at', startDate.toISOString())
      .lte('created_at', endDate.toISOString())
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Supabase query error:', error);
      return res.status(500).json({ 
        error: 'Failed to fetch orders data',
        details: error.message
      });
    }

    console.log(`Query returned ${ordersData?.length || 0} orders`);

    // Group orders by date
    const groupedData = {};
    ordersData?.forEach(order => {
      const date = order.created_at.split('T')[0]; // Get date part only
      if (!groupedData[date]) {
        groupedData[date] = { orders: 0, revenue: 0 };
      }
      groupedData[date].orders += 1;
      groupedData[date].revenue += parseFloat(order.total_price) || 0;
    });

    // Convert to array format for charts
    const chartData = Object.entries(groupedData).map(([date, data]) => ({
      date,
      orders: data.orders,
      revenue: Math.round(data.revenue * 100) / 100 // Round to 2 decimal places
    }));

    res.json(chartData);
  } catch (error) {
    console.error('Orders by date error:', error);
    res.status(500).json({ error: 'Failed to fetch orders by date' });
  }
}

// Get top customers by spend
export async function getTopCustomers(req, res) {
  try {
    // Log incoming request details
    console.log('getTopCustomers - Request details:', {
      query: req.query,
      validatedShopDomain: req.validatedShopDomain,
      path: req.path,
      method: req.method
    });
    
    // shop_domain is already validated by middleware
    const shop_domain = req.validatedShopDomain;
    const limit = parseInt(req.query.limit) || 5;

    // Log parameters being used
    console.log('Using parameters:', {
      shop_domain,
      limit
    });

    // Validate database connection first
    try {
      console.log('Verifying database connection...');
      const { data: testData, error: testError } = await supabase
        .from('orders')
        .select('order_id')
        .limit(1);

      if (testError) {
        console.error('Database connection test failed:', testError);
        return res.status(500).json({
          error: 'Database connection failed',
          details: testError.message,
          code: testError.code
        });
      }
      console.log('Database connection verified successfully');
    } catch (dbError) {
      console.error('Database connection test threw error:', dbError);
      return res.status(500).json({
        error: 'Database connection failed',
        details: dbError.message
      });
    }

    // First get orders grouped by customer_id with total spend
    console.log('Fetching orders for shop_domain:', shop_domain);
    const { data: orderTotals, error: orderError } = await supabase
      .from('orders')
      .select('customer_id, total_price')
      .eq('shop_domain', shop_domain)
      .not('customer_id', 'is', null);

    if (orderError) {
      console.error('Error fetching orders:', {
        error: orderError,
        errorMessage: orderError.message,
        errorCode: orderError.code,
        query: {
          shop_domain,
          limit
        }
      });
      return res.status(500).json({ 
        error: 'Failed to fetch order data',
        details: orderError.message,
        code: orderError.code
      });
    }

    console.log(`Successfully fetched ${orderTotals?.length || 0} orders`);

    // Create a map to store spending totals by customer
    const spendingMap = {};
    orderTotals?.forEach(order => {
      const customerId = order.customer_id;
      if (!spendingMap[customerId]) {
        spendingMap[customerId] = {
          totalSpent: 0,
          orders: 0
        };
      }
      spendingMap[customerId].totalSpent += parseFloat(order.total_price || 0);
      spendingMap[customerId].orders += 1;
    });

    // Get top customer IDs by spend
    const sortedCustomerIds = Object.entries(spendingMap)
      .sort(([, a], [, b]) => b.totalSpent - a.totalSpent)
      .slice(0, parseInt(limit))
      .map(([id]) => id);

    if (sortedCustomerIds.length === 0) {
      return res.json([]);
    }

    // Get customer details for top spenders
    console.log('Fetching customer details for top spenders...');
    const { data: customerDetails, error: customerError } = await supabase
      .from('customers')
      .select('customer_id, first_name, last_name, email')
      .eq('shop_domain', shop_domain)
      .in('customer_id', sortedCustomerIds);

    if (customerError) {
      console.error('Error fetching customer details:', customerError);
      return res.status(500).json({ error: 'Failed to fetch customer details' });
    }

    // Combine customer details with spending data and maintain sort order
    const result = sortedCustomerIds
      .map(id => {
        const customer = customerDetails?.find(c => c.customer_id === id);
        if (!customer) return null;

        return {
          id: customer.customer_id,
          name: `${customer.first_name || ''} ${customer.last_name || ''}`.trim() || 'Unknown Customer',
          email: customer.email || 'No email',
          totalSpent: spendingMap[id].totalSpent,
          orders: spendingMap[id].orders
        };
      })
      .filter(customer => customer !== null);

    console.log(`Returning ${result.length} top customers`);
    res.json(result);
  } catch (error) {
    console.error('Top customers error:', error);
    res.status(500).json({ error: 'Failed to fetch top customers' });
  }
}

// Get additional analytics data for trend charts
export async function getAnalyticsData(req, res) {
  try {
    const { shop_domain } = req.query;
    
    if (!shop_domain) {
      return res.status(400).json({ error: 'shop_domain is required' });
    }

    // 1. Revenue by Month (last 6 months)
    const { data: revenueData, error: revenueError } = await supabase
      .from('orders')
      .select('total_price, created_at')
      .eq('shop_domain', shop_domain)
      .gte('created_at', new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000).toISOString())
      .order('created_at', { ascending: true });

    if (revenueError) {
      console.error('Error fetching revenue data:', revenueError);
    }

    // Group revenue by month
    const monthlyRevenue = {};
    revenueData?.forEach(order => {
      const date = new Date(order.created_at);
      const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      if (!monthlyRevenue[monthKey]) {
        monthlyRevenue[monthKey] = { revenue: 0, orders: 0 };
      }
      monthlyRevenue[monthKey].revenue += parseFloat(order.total_price) || 0;
      monthlyRevenue[monthKey].orders += 1;
    });

    const revenueByMonth = Object.entries(monthlyRevenue)
      .map(([month, data]) => ({
        month,
        revenue: Math.round(data.revenue * 100) / 100,
        orders: data.orders,
        avgOrderValue: Math.round((data.revenue / data.orders) * 100) / 100 || 0
      }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // 2. Order Value Distribution
    const { data: orderValues, error: orderValuesError } = await supabase
      .from('orders')
      .select('total_price')
      .eq('shop_domain', shop_domain);

    if (orderValuesError) {
      console.error('Error fetching order values:', orderValuesError);
    }

    const valueRanges = {
      '$0-$25': 0,
      '$25-$50': 0,
      '$50-$100': 0,
      '$100-$200': 0,
      '$200+': 0
    };

    orderValues?.forEach(order => {
      const value = parseFloat(order.total_price) || 0;
      if (value <= 25) valueRanges['$0-$25']++;
      else if (value <= 50) valueRanges['$25-$50']++;
      else if (value <= 100) valueRanges['$50-$100']++;
      else if (value <= 200) valueRanges['$100-$200']++;
      else valueRanges['$200+']++;
    });

    const orderValueDistribution = Object.entries(valueRanges).map(([range, count]) => ({
      range,
      count,
      percentage: orderValues?.length ? Math.round((count / orderValues.length) * 100) : 0
    }));

    // 3. Customer Acquisition Trend (new customers per month)
    const { data: customerData, error: customerError } = await supabase
      .from('customers')
      .select('created_at')
      .eq('shop_domain', shop_domain)
      .gte('created_at', new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000).toISOString())
      .order('created_at', { ascending: true });

    if (customerError) {
      console.error('Error fetching customer data:', customerError);
    }

    const monthlyCustomers = {};
    customerData?.forEach(customer => {
      const date = new Date(customer.created_at);
      const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      monthlyCustomers[monthKey] = (monthlyCustomers[monthKey] || 0) + 1;
    });

    const customerAcquisition = Object.entries(monthlyCustomers)
      .map(([month, newCustomers]) => ({ month, newCustomers }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // 4. Order Status Distribution (keep this as it's useful)
    const { data: orderStatusData, error: statusError } = await supabase
      .from('orders')
      .select('financial_status, fulfillment_status')
      .eq('shop_domain', shop_domain);

    if (statusError) {
      console.error('Error fetching order status:', statusError);
    }

    const statusCounts = {
      'Completed': 0,
      'Processing': 0,
      'Shipped': 0,
      'Cancelled': 0
    };

    orderStatusData?.forEach(order => {
      const financial = order.financial_status?.toLowerCase();
      const fulfillment = order.fulfillment_status?.toLowerCase();
      
      if (financial === 'paid' && fulfillment === 'fulfilled') {
        statusCounts['Completed']++;
      } else if (financial === 'paid' && fulfillment === 'shipped') {
        statusCounts['Shipped']++;
      } else if (financial === 'paid') {
        statusCounts['Processing']++;
      } else if (financial === 'refunded' || financial === 'voided') {
        statusCounts['Cancelled']++;
      } else {
        statusCounts['Processing']++;
      }
    });

    const orderStatusDistribution = Object.entries(statusCounts).map(([name, value]) => ({
      name,
      value,
      color: {
        'Completed': '#10b981',
        'Processing': '#f59e0b',
        'Shipped': '#3b82f6',
        'Cancelled': '#ef4444'
      }[name]
    }));

    res.json({
      revenueByMonth,
      orderValueDistribution,
      customerAcquisition,
      orderStatusDistribution
    });
  } catch (error) {
    console.error('Analytics data error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics data' });
  }
}

// Get product analytics data
export async function getProductAnalytics(req, res) {
  try {
    console.log('Starting getProductAnalytics with request query:', req.query);
    
    const shop_domain = req.query.shop_domain || req.tenant?.shopDomain || req.tenant?.id;
    
    if (!shop_domain) {
      console.log('Missing shop_domain in request');
      return res.status(400).json({ error: 'shop_domain is required' });
    }

    console.log('Fetching product analytics for shop_domain:', shop_domain);

    try {
      // First try a simple query to verify table access and connection
      const { data: testData, error: testError } = await supabase
        .from('products')
        .select('product_id')
        .limit(1);

      if (testError) {
        console.error('Database connection test failed:', testError);
        return res.status(500).json({
          error: 'Database connection failed',
          details: testError.message
        });
      }
    } catch (testError) {
      console.error('Database connection test threw error:', testError);
      return res.status(500).json({
        error: 'Database connection failed',
        details: testError.message
      });
    }

    // Get total active products count
    const { count: activeProductsCount, error: countError } = await supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('shop_domain', shop_domain)
      .eq('status', 'active');

    if (countError) {
      console.error('Error counting active products:', countError);
      return res.status(500).json({
        error: 'Failed to count active products',
        details: countError.message
      });
    }

    // Get top 5 products by orders
    const { data: topProducts, error: topError } = await supabase
      .from('order_items')
      .select('product_id, quantity')
      .eq('shop_domain', shop_domain);

    if (topError) {
      console.error('Error fetching top products:', topError);
      return res.status(500).json({
        error: 'Failed to fetch top products',
        details: topError.message
      });
    }

    // Process top products
    const productCounts = {};
    topProducts?.forEach(item => {
      productCounts[item.product_id] = (productCounts[item.product_id] || 0) + (item.quantity || 1);
    });

    // Get product details for top products
    const topProductIds = Object.entries(productCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([id]) => id);

    const { data: topProductDetails, error: detailsError } = await supabase
      .from('products')
      .select('product_id, title, vendor, product_type')
      .eq('shop_domain', shop_domain)
      .in('product_id', topProductIds);

    if (detailsError) {
      console.error('Error fetching product details:', detailsError);
      return res.status(500).json({
        error: 'Failed to fetch product details',
        details: detailsError.message
      });
    }

    // Get product categories
    const { data: categories, error: categoriesError } = await supabase
      .from('products')
      .select('product_type')
      .eq('shop_domain', shop_domain);

    if (categoriesError) {
      console.error('Error fetching product categories:', categoriesError);
      return res.status(500).json({
        error: 'Failed to fetch product categories',
        details: categoriesError.message
      });
    }

    // Process categories
    const categoryCount = {};
    categories?.forEach(product => {
      if (product.product_type) {
        categoryCount[product.product_type] = (categoryCount[product.product_type] || 0) + 1;
      }
    });

    const analyticsData = {
      active_products: activeProductsCount || 0,
      top_products: topProductDetails?.map(product => ({
        ...product,
        total_ordered: productCounts[product.product_id]
      })).sort((a, b) => b.total_ordered - a.total_ordered) || [],
      product_categories: Object.entries(categoryCount)
        .map(([type, count]) => ({
          product_type: type,
          total_products: count
        }))
        .sort((a, b) => b.total_products - a.total_products)
    };

    console.log('Product analytics data:', analyticsData);

    return res.json(analyticsData);

  } catch (error) {
    console.error('Error in getProductAnalytics:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      details: error.message 
    });
  }
}

// Get orders with pagination and filters
export async function getOrders(req, res) {
  try {
    console.log('Starting getOrders with request query:', req.query);
    
    const { shop_domain, limit = 10, page = 1 } = req.query;
    
    if (!shop_domain) {
      console.log('Missing shop_domain in request');
      return res.status(400).json({ error: 'shop_domain is required' });
    }

    console.log('Fetching orders for shop_domain:', shop_domain);

    // First verify orders table exists and is accessible
    try {
      console.log('Verifying orders table access...');
      const { data: testData, error: testError } = await supabase
        .from('orders')
        .select('order_id')
        .limit(1);

      if (testError) {
        console.error('Orders table access test failed:', testError);
        return res.status(500).json({ 
          error: 'Database connection failed', 
          details: testError.message 
        });
      }
      console.log('Orders table access verified');
    } catch (testError) {
      console.error('Orders table access test threw error:', testError);
      return res.status(500).json({ 
        error: 'Database connection failed', 
        details: testError.message 
      });
    }

    // Calculate offset for pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    console.log('Using pagination:', { limit, page, offset });

    // Get orders with customer details
    console.log('Executing orders query...');
    try {
      // First get just the orders
      const { data: orders, error: ordersError, count } = await supabase
        .from('orders')
        .select('*', { count: 'exact' })
        .eq('shop_domain', shop_domain)
        .order('created_at', { ascending: false })
        .range(offset, offset + parseInt(limit) - 1);

      if (ordersError) {
        console.error('Error fetching orders:', ordersError);
        return res.status(500).json({ 
          error: 'Failed to fetch orders',
          details: ordersError.message 
        });
      }

      if (!orders) {
        console.log('No orders found');
        return res.json({
          orders: [],
          total: 0
        });
      }

      console.log(`Found ${orders.length} orders`);

      // Get customer details for these orders
      const customerIds = orders
        .map(order => order.customer_id)
        .filter(id => id != null);

      console.log('Fetching customer details for IDs:', customerIds);

      const { data: customers, error: customersError } = await supabase
        .from('customers')
        .select('*')
        .in('customer_id', customerIds);

      if (customersError) {
        console.error('Error fetching customers:', customersError);
      }

      // Create a map of customer details for quick lookup
      const customerMap = (customers || []).reduce((map, customer) => {
        map[customer.customer_id] = customer;
        return map;
      }, {});

      // Format the orders data
      const formattedOrders = orders.map(order => {
        const customer = customerMap[order.customer_id] || {};
        return {
          id: order.order_id,
          orderNumber: order.order_number,
          date: order.created_at ? new Date(order.created_at).toISOString() : null,
          customerName: customer ? 
            `${customer.first_name || ''} ${customer.last_name || ''}`.trim() || 'No Name' : 
            'No Name',
          customerEmail: customer?.email || 'No Email',
          total: parseFloat(order.total_price || 0).toFixed(2),
          status: order.financial_status || 'pending',
          paymentStatus: order.financial_status || 'pending',
          fulfillmentStatus: order.fulfillment_status || 'unfulfilled'
        };
      });

      console.log('Successfully formatted orders:', formattedOrders.length);

      return res.json({
        orders: formattedOrders,
        total: count
      });

    } catch (error) {
      console.error('Error in orders query:', error);
      return res.status(500).json({ 
        error: 'Failed to process orders query',
        details: error.message 
      });
    }

    if (ordersError) {
      console.error('Error fetching orders:', ordersError);
      return res.status(500).json({ 
        error: 'Failed to fetch orders',
        details: ordersError.message 
      });
    }

    // Format the orders data
    const formattedOrders = orders?.map(order => {
      console.log('Processing order:', order); // Debug log
      return {
        id: order.order_id,
        orderNumber: order.order_number,
        date: order.created_at,
        customerName: order.customer ? 
          `${order.customer.first_name || ''} ${order.customer.last_name || ''}`.trim() || 'No Name' : 
          'No Name',
        customerEmail: order.customer?.email || 'No Email',
        total: parseFloat(order.total_price || 0).toFixed(2),
        status: order.financial_status || 'pending',
        paymentStatus: order.financial_status || 'pending',
        fulfillmentStatus: order.fulfillment_status || 'unfulfilled'
      };
    }) || [];

    console.log(`Found ${formattedOrders.length} orders out of ${count}`);

    return res.json({
      orders: formattedOrders,
      total: count
    });

  } catch (error) {
    console.error('Error in getOrders:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      details: error.message 
    });
  }
}