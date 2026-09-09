import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';

const seedAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('🌱 Connecting to database for seeding...');

        // Check if admin already exists
        let admin = await User.findOne({ username: 'admin' });

        if (admin) {
            console.log('🔄 Admin user exists. Updating password...');
            admin.password = 'Rebooted123';
            admin.markModified('password'); // Force hashing even if value unchanged
            admin.mustChangePassword = true;
            await admin.save();
            console.log('✅ Admin password reset to: Rebooted123');
        } else {
            console.log('🌱 Creating default admin...');
            admin = new User({
                username: 'admin',
                password: 'Rebooted123',
                displayName: 'Tom',
                role: 'admin',
                mustChangePassword: true
            });
            await admin.save();
            console.log('✅ Admin user created successfully!');
            console.log('Username: admin');
            console.log('Password: Rebooted123');
        }

        await mongoose.connection.close();
        console.log('👋 Seeding complete. Connection closed.');
    } catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
};

seedAdmin();
