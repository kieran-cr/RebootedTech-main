
import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { attachDatabasePool } from '@vercel/functions';
import apiRoutes from '../server/routes/api.js';

const app = express();

process.on('warning', warning => {
    if (warning.code === 'DEP0169') {
        console.warn(warning.stack);
    }
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false }));

app.use('/api', apiRoutes);

let connection;

async function connectToDatabase() {
    if (!connection) {
        connection = mongoose.connect(
            process.env.MONGODB_URI,
            {
                appName: 'RebootedTech-Vercel',
                serverSelectionTimeoutMS: 15000,
                connectTimeoutMS: 15000,
                maxPoolSize: 10,
                minPoolSize: 0,
                maxIdleTimeMS: 5000,
                waitQueueTimeoutMS: 15000
            }
        ).then(instance => {
            attachDatabasePool(
                instance.connection.getClient()
            );

            console.log('MongoDB connection established');

            return instance;
        }).catch(error => {
            connection = null;
            throw error;
        });
    }

    return connection;
}

export default async (req, res) => {
    try {
        await connectToDatabase();
        return app(req, res);
    } catch (error) {
        console.error('Database connection failed:', {
            name: error.name,
            message: error.message
        });

        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json');

        res.end(JSON.stringify({
            message: 'The booking service is temporarily unavailable. Please retry; your booking has not been confirmed.'
        }));
    }
};
