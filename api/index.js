import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { waitUntil } from '@vercel/functions';
import apiRoutes from '../server/routes/api.js';

const app = express();
app.locals.waitUntil = waitUntil;

// Include the caller in deployment logs so the dependency can be identified.
process.on('warning', warning => {
    if (warning.code === 'DEP0169') console.warn(warning.stack);
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false }));

// Routes
app.use('/api', apiRoutes);

// Share an in-flight connection across concurrent serverless requests.
let connection;
async function connectToDatabase() {
    if (!connection) {
        connection = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000, waitQueueTimeoutMS: 8000 }).catch(error => {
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
        console.error('Database connection failed:', error.message);
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ message: 'The booking service is temporarily unavailable. Please retry; your booking has not been confirmed.' }));
    }
};
