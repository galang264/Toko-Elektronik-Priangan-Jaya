const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

module.exports = sequelize.define('Garansi', {
  ID_garansi: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  tanggal_mulai: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  tanggal_akhir: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('aktif', 'diklaim', 'kadaluarsa'),
    defaultValue: 'aktif',
  },
  keluhan: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  bukti_kerusakan: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  status_pengajuan: {
    type: DataTypes.ENUM('menunggu', 'diproses', 'disetujui', 'ditolak'),
    defaultValue: 'menunggu',
    allowNull: false,
  },
  catatan_karyawan: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'garansi',
});