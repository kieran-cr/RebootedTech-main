import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRoutes from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' })); // Increase limit for photo uploads

// Serve static files from dist folder (for production build)
app.use(express.static(path.join(__dirname, '../dist')));

// Routes
app.use('/api', apiRoutes);

// SPA Catch-all: Serve index.html for all non-API routes
app.get(/(.*)/, (req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'), (err) => {
        if (err) {
            // If dist/index.html doesn't exist (dev mode), send a simple response
            res.status(200).send(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Rebooted Tech</title>
                </head>
                <body>
                    <div id="root"></div>
                    <script type="module" src="/src/main.jsx"></script>
                </body>
                </html>
            `);
        }
    });
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Connected to MongoDB Atlas'))
    .catch(err => console.error('Could not connect to MongoDB:', err));

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
