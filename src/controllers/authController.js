
const AuthService = require('../services/AuthService');

exports.registrasi = async (req, res) => {
  const user = await AuthService.registrasi(req.body);

  res.status(201).json({
    message: 'Registrasi Berhasil',
    user
  });
};

exports.login = async (req, res) => {
  const result = await AuthService.login(req.body);

  return res.status(200).json(result);
};

exports.lupaPassword = async (req, res) => {
  const result = await AuthService.lupaPassword(req.body.email);

  return res.status(200).json(result);
};

exports.resetPassword = async (req, res) => {
  await AuthService.resetPassword(
    req.body.token,
    req.body.passwordBaru
  );

  return res.status(200).json({
    message: 'Password berhasil diubah'
  });
};

exports.logout = (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Berhasil logout.'
  });
};
