const mongoose = require('mongoose');
const User = require('./models/User');
const Course = require('./models/Course');
const Workout = require('./models/Workout');

// Замени на свой URI или возьми из env
const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/config?retryWrites=true';

async function seed() {
  let session;
  try {
    // 1. Подключаемся к БД
    await mongoose.connect(uri);
    console.log('✅ Подключение к MongoDB установлено');

    // Начинаем транзакцию (опционально, но надежно для seeding)
    session = await mongoose.startSession();
    session.startTransaction();

    // 2. Очищаем коллекции
    await Promise.all([
      User.deleteMany({}, { session }),
      Course.deleteMany({}, { session }),
      Workout.deleteMany({}, { session })
    ]);
    console.log('🗑️ Коллекции очищены');

    // 3. Создаем воркауты сначала, чтобы получить их реальные ID
    const workout1 = await Workout.create([{
      name: 'Урок 2. Основные движения',
      video: 'https://www.youtube.com/embed/gJPs7b8SpVw',
      exercises: [{ name: 'Крендель (15 повторений)', quantity: 15 }]
    }], { session })[0];

    const workout2 = await Workout.create([{
      name: 'Урок 3. Продвинутые движения',
      video: 'https://www.youtube.com/embed/anothervideo',
      exercises: [{ name: 'Отжимания (20 повторений)', quantity: 20 }]
    }], { session })[0];

    console.log(`🏋️ Воркауты созданы: ${workout1._id}, ${workout2._id}`);

    // 4. Создаем курс, используя реальные ID воркаутов
    const course1 = await Course.create([{
      nameRU: 'Йога',
      nameEN: 'Yoga',
      description: 'Описание курса Йога...',
      directions: [],
      fitting: [],
      workouts: [workout1._id, workout2._id], // Используем реальные ID
      difficulty: 'сложный',
      durationInDays: 20,
      dailyDurationInMinutes: { from: 20, to: 40 },
    }], { session })[0];

    console.log(`🧘 Курс создан: ${course1._id}`);

    // 5. Фиксируем транзакцию
    await session.commitTransaction();
    console.log('✨ База данных успешно заполнена стартовыми данными!');

  } catch (error) {
    console.error('💥 Ошибка при заполнении БД:', error.message);
    if (session) {
      await session.abortTransaction();
      console.log('❌ Транзакция отменена из-за ошибки');
    }
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Соединение с БД закрыто');
  }
}

seed();
