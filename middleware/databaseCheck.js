import supabase from '../config/db.js';

export const checkDatabaseConnection = async (req, res, next) => {
    try {
        // Try a simple query to verify database connection
        const { data, error } = await supabase
            .from('orders')
            .select('order_id')
            .limit(1);

        if (error) {
            console.error('Database connection error:', error);
            return res.status(500).json({
                error: 'Database connection error',
                message: 'Could not connect to the database. Please check your configuration.',
                details: error.message
            });
        }

        // Store the connection status in the request object
        req.dbConnected = true;
        next();
    } catch (error) {
        console.error('Middleware error:', error);
        return res.status(500).json({
            error: 'Server error',
            message: 'An error occurred while checking database connection',
            details: error.message
        });
    }
};