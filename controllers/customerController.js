import supabase from '../config/db.js';

export async function getCustomers(req, res) {
  try {
    const shop_domain = req.query.shop_domain || req.tenant?.shopDomain || req.tenant?.id;
    const { limit = 50, page = 1, email } = req.query;
    
    if (!shop_domain) {
      return res.status(400).json({ error: 'shop_domain is required' });
    }

    console.log('Fetching customers for shop_domain:', shop_domain);

    // Calculate offset for pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Build the query
    let query = supabase
      .from('customers')
      .select('customer_id, email, first_name, last_name, created_at, orders!left(*)', { count: 'exact' })
      .eq('shop_domain', shop_domain)
      .order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    // Add email filter if provided
    if (email) {
      query = query.ilike('email', `%${email}%`);
    }

    // Execute the query
    const { data: customers, error: customersError, count } = await query;

    if (customersError) {
      console.error('Error fetching customers:', customersError);
      return res.status(500).json({ error: 'Failed to fetch customers' });
    }

    // Format customers response
    const formattedCustomers = customers.map(customer => {
      const orders = customer.orders || [];
      const totalSpent = orders.reduce((sum, order) => sum + parseFloat(order.total_price || 0), 0);

      return {
        id: customer.customer_id,
        firstName: customer.first_name || '',
        lastName: customer.last_name || '',
        email: customer.email || 'No email',
        totalSpent: Math.round(totalSpent * 100) / 100,
        createdAt: customer.created_at,
        orders: orders.map(order => ({
          id: order.order_id,
          totalPrice: order.total_price
        }))
      };
    });

    res.json({
      customers: formattedCustomers,
      total: count,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Customers fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
}