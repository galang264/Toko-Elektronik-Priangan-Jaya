
const S = require('../services/GaransiService');
const { Garansi } = require('../models');
const path = require('path');
const fs = require('fs');

exports.ajukan = async (req, res) => {
  const buktiKerusakan = req.file
    ? `uploads/garansi/${req.file.filename}`
    : null;

  const hasil = await S.ajukan({
    pelangganId: req.user.id,
    transaksiId: req.body.transaksiId,
    keluhan: req.body.keluhan,
    buktiKerusakan,
  });

  res.status(201).json(hasil);
};

exports.klaim = async (req, res) => {
  const hasil = await S.klaim({
    id: req.params.id,
    keputusan: req.body.keputusan,
    catatanKaryawan: req.body.catatan_karyawan,
  });

  res.json(hasil);
};

exports.daftar = async (req, res) => {
  res.json(await S.daftar(req.user));
};

// Melihat foto bukti kerusakan
exports.bukti = async (req, res) => {
  const garansi = await Garansi.findByPk(req.params.id);

  if (!garansi) {
    return res.status(404).json({
      message: 'Data garansi tidak ditemukan',
    });
  }

  if (
    req.user.role === 'pelanggan' &&
    Number(garansi.pelangganId) !== Number(req.user.id)
  ) {
    return res.status(403).json({
      message: 'Anda tidak memiliki akses ke bukti ini',
    });
  }

  if (!['pelanggan', 'karyawan', 'owner'].includes(req.user.role)) {
    return res.status(403).json({
      message: 'Akses ditolak',
    });
  }

  if (!garansi.bukti_kerusakan) {
    return res.status(404).json({
      message: 'Foto bukti kerusakan tidak tersedia',
    });
  }

  const namaFile = path.basename(garansi.bukti_kerusakan);
  const lokasiFile = path.join(
    process.cwd(),
    'uploads',
    'garansi',
    namaFile
  );

  if (!fs.existsSync(lokasiFile)) {
    return res.status(404).json({
      message: 'File foto tidak ditemukan',
    });
  }

  res.sendFile(lokasiFile);
};
