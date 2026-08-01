// server.js
const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Course = require('./models/Course');
const Workout = require('./models/Workout');
const Progress = require('./models/Progress');

const app = express();
app.use(bodyParser.json());

const SECRET_KEY = 'your_secret_key'; // замените на надежный секрет

// подключение к базе
const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/config?retryWrites=true';
// Валидации
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}
function validatePassword(password) {
  const lengthOk = password.length >= 6;
  const specialCharsCount = (password.match(/[^A-Za-z0-9]/g) || []).length;
  const hasUpperCase = /[A-Z]/.test(password);
  const specialCharsOk = specialCharsCount >= 2;
  const upperCaseOk = hasUpperCase;
  if (!lengthOk) return 'Пароль должен содержать не менее 6 симоволов';
  if (!specialCharsOk) return 'Пароль должен содержать не менее 2 спецсимволов';
  if (!upperCaseOk) return 'Пароль должен содержать как минимум одну заглавную букву';
  return null;
}

// Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(404).json({ message: 'Требуется токен' });
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(404).json({ message: 'Недействительный токен' });
    req.user = user;
    next();
  });
}

// Регистрация
app.post('/api/fitness/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!validateEmail(email)) {
    return res.status(404).json({ message: 'Введите корректный Email' });
  }
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(404).json({ message: 'Пользователь с таким email уже существует' });
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    return res.status(404).json({ message: passwordError });
  }
  const hashedPassword = bcrypt.hashSync(password, 10);
  const newUser = new User({ email, password: hashedPassword, selectedCourses: [] });
  await newUser.save();
  res.json({ message: 'Регистрация прошла успешно!' });
});

// Вход
app.post('/api/fitness/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ message: 'Пользователь с таким email не найден' });
  }
  if (!bcrypt.compareSync(password, user.password)) {
    return res.status(404).json({ message: 'Неверный пароль' });
  }
  const token = jwt.sign({ email: user.email }, SECRET_KEY, { expiresIn: '7d' });
  res.json({ token });
});

// Получение данных пользователя
app.get('/api/fitness/users/me', authenticateToken, async (req, res) => {
  const user = await User.findOne({ email: req.user.email });
  if (!user) return res.status(404).json({ message: 'Пользователь не найден' });
  res.json({ email: user.email, selectedCourses: user.selectedCourses });
});

// Получить все курсы
app.get('/api/fitness/courses', async (req, res) => {
  const allCourses = await Course.find({});
  res.json(allCourses);
});

// Получить курс по ID
app.get('/api/fitness/courses/:courseId', async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return res.status(404).json({ message: 'Курс не найден' });
  res.json(course);
});

// Получить тренировки курса
app.get('/api/fitness/courses/:courseId/workouts', async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return res.status(404).json({ message: 'Курс не найден' });
  const courseWorkouts = await Workout.find({ _id: { $in: course.workouts } });
  res.json(courseWorkouts);
});

// Добавить курс у пользователя
app.post('/api/fitness/users/me/courses', authenticateToken, async (req, res) => {
  const { courseId } = req.body;
  const user = await User.findOne({ email: req.user.email });
  const course = await Course.findById(courseId);
  if (!course) return res.status(404).json({ message: 'Курс не найден' });
  if (!user.selectedCourses.includes(courseId)) {
    user.selectedCourses.push(courseId);
    await user.save();
  }
  res.json({ message: 'Курс успешно добавлен' });
});

// Удалить курс
app.delete('/api/fitness/users/me/courses/:courseId', authenticateToken, async (req, res) => {
  const { courseId } = req.params;
  const user = await User.findOne({ email: req.user.email });
  user.selectedCourses = user.selectedCourses.filter(id => id !== courseId);
  await user.save();
  res.json({ message: 'Курс удален' });
});

// Получить прогресс по курсу
app.get('/api/fitness/users/me/progress', authenticateToken, async (req, res) => {
  const { courseId, workoutId } = req.query;
  const email = req.user.email;
  let progressDoc = await Progress.findOne({ userEmail: email, courseId });
  if (!progressDoc) {
    progressDoc = new Progress({ userEmail: email, courseId, workoutsProgress: [], courseCompleted: false });
    await progressDoc.save();
  }
  if (workoutId) {
    const wp = progressDoc.workoutsProgress.find(wp => wp.workoutId === workoutId);
    if (!wp) return res.status(404).json({ message: 'Прогресс по тренировке не найден' });
    return res.json(wp);
  } else {
    res.json({
      courseId,
      courseCompleted: progressDoc.courseCompleted,
      workoutsProgress: progressDoc.workoutsProgress,
    });
  }
});

// Обновление прогресса по тренировке
app.patch('/api/fitness/courses/:courseId/workouts/:workoutId', authenticateToken, async (req, res) => {
  const { courseId, workoutId } = req.params;
  const { progressData } = req.body;
  const email = req.user.email;

  if (!Array.isArray(progressData)) {
    return res.status(404).json({ message: 'Некорректные данные' });
  }

  let progressDoc = await Progress.findOne({ userEmail: email, courseId });
  if (!progressDoc) {
    progressDoc = new Progress({ userEmail: email, courseId, workoutsProgress: [], courseCompleted: false });
  }

  let wp = progressDoc.workoutsProgress.find(wp => wp.workoutId === workoutId);
  if (!wp) {
    wp = {
      workoutId,
      workoutCompleted: true,
      progressData,
    };
    progressDoc.workoutsProgress.push(wp);
  } else {
    wp.progressData = progressData;
    wp.workoutCompleted = true;
  }

  await progressDoc.save();
  res.json({ message: 'Прогресс обновлен' });
});

// Сброс прогресса по тренировке
app.patch('/api/fitness/courses/:courseId/workouts/:workoutId/reset', authenticateToken, async (req, res) => {
  const { courseId, workoutId } = req.params;
  const email = req.user.email;
  const progressDoc = await Progress.findOne({ userEmail: email, courseId });
  if (progressDoc) {
    progressDoc.workoutsProgress = progressDoc.workoutsProgress.filter(wp => wp.workoutId !== workoutId);
    await progressDoc.save();
  }
  res.json({ message: 'Прогресс сброшен' });
});

// Запуск сервера
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});