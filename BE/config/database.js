require('dotenv').config();
const mongoose = require('mongoose');

// Singleton
let isConnected = false;

// DB 연결 설정
const hosts = process.env.MONGO_HOSTS;
const uri = `mongodb://${hosts}/${process.env.MONGO_DATABASE_NAME}?ssl=true&replicaSet=${process.env.MONGO_REPLICA}&authSource=admin&retryWrites=true&w=majority`;

// DB 연결 함수
const connectDB = async () => {

    if(isConnected) return mongoose;

    try{
        await mongoose.connect(uri, {
            user: process.env.MONGO_USER,
            pass: process.env.MONGO_PASS,
            appName: process.env.MONGO_APP_NAME,
        });

        isConnected = true;
        console.log("✅ MongoDB 연결 성공");
        return mongoose;
        
    }catch(error){
        console.error('❌ 연결 실패:', error);
        throw error;
    }
}

// 서버 종료 시 DB 연결 해제
process.on('SIGINT', async () => {
    if (isConnected) {
        await mongoose.connection.close();
        console.log('MongoDB 연결이 종료되었습니다.');
    }
    process.exit(0);
});

// export
module.exports = {
    connectDB,
    mongoose,
    isConnected: () => isConnected,
};
