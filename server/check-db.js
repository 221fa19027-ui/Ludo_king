import 'dotenv/config';
import mongoose from 'mongoose';
if(!process.env.MONGODB_URI)throw Error('Set MONGODB_URI in server/.env');
try{
 await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 await mongoose.connection.db.command({ping:1});
 console.log('MongoDB connection succeeded.');
}finally{await mongoose.disconnect();}
