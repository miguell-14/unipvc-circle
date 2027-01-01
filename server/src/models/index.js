// Carrega todos os modelos num só sítio.
// Uso nas rotas: const { User, Event } = require('../models');
module.exports = {
  User: require('./User'),
  Organization: require('./Organization'),
  Event: require('./Event'),
  Follow: require('./Follow'),
  Attendance: require('./Attendance'),
  Comment: require('./Comment'),
  Announcement: require('./Announcement'),
  Notification: require('./Notification'),
  Image: require('./Image'),
  PasswordReset: require('./PasswordReset'),
};
