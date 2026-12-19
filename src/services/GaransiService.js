
const { Garansi, Transaksi } = require('../models');
const HttpError = require('../utils/HttpError');

const LAMA_GARANSI_HARI = 365;

exports.ajukan = async ({
  pelangganId,
  transaksiId,
  keluhan,
  buktiKerusakan,
}) => {
  if (!transaksiId) {
    throw new HttpError('ID transaksi wajib diisi');
  }

  if (!keluhan || !keluhan.trim()) {
    throw new HttpError('Keluhan kerusakan wajib diisi');
  }

  if (!buktiKerusakan) {
    throw new HttpError('Foto bukti kerusakan wajib diunggah');
  }

  const trx = await Transaksi.findByPk(transaksiId);

  if (!trx) {
    throw new HttpError('Transaksi tidak ditemukan', 404);
  }

  if (Number(trx.pelangganId) !== Number(pelangganId)) {
    throw new HttpError('Bukan transaksi Anda', 403);
  }

  if (trx.status !== 'lunas') {
    throw new HttpError('Transaksi belum lunas');
  }

  const garansiAda = await Garansi.findOne({
    where: { transaksiId },
  });

  if (garansiAda) {
    throw new HttpError('Garansi untuk transaksi ini sudah ada');
  }

  const mulai = new Date();
  const akhir = new Date(
    mulai.getTime() + LAMA_GARANSI_HARI * 86400000
  );

  return Garansi.create({
    transaksiId,
    pelangganId,
    tanggal_mulai: mulai,
    tanggal_akhir: akhir,
    status: 'aktif',
    keluhan: keluhan.trim(),
    bukti_kerusakan: buktiKerusakan,
    status_pengajuan: 'menunggu',
    catatan_karyawan: null,
  });
};

// Keputusan pengajuan oleh karyawan
exports.klaim = async ({ id, keputusan, catatanKaryawan }) => {
  const g = await Garansi.findByPk(id);

  if (!g) {
    throw new HttpError('Garansi tidak ditemukan', 404);
  }

  if (!['menunggu', 'diproses'].includes(g.status_pengajuan)) {
    throw new HttpError('Pengajuan sudah diproses');
  }

  if (!['disetujui', 'ditolak'].includes(keputusan)) {
    throw new HttpError(
      'Keputusan harus disetujui atau ditolak'
    );
  }

  const sekarang = new Date();
  const akhir = new Date(g.tanggal_akhir);
  akhir.setHours(23, 59, 59, 999);

  if (sekarang > akhir) {
    await g.update({
      status: 'kadaluarsa',
      status_pengajuan: 'ditolak',
      catatan_karyawan: 'Masa garansi sudah berakhir.',
    });

    throw new HttpError('Garansi sudah kadaluarsa');
  }

  if (keputusan === 'disetujui') {
    return g.update({
      status: 'diklaim',
      status_pengajuan: 'disetujui',
      catatan_karyawan:
        catatanKaryawan?.trim() ||
        'Pengajuan garansi disetujui.',
    });
  }

  if (!catatanKaryawan || !catatanKaryawan.trim()) {
    throw new HttpError('Alasan penolakan wajib diisi');
  }

  return g.update({
    status: 'aktif',
    status_pengajuan: 'ditolak',
    catatan_karyawan: catatanKaryawan.trim(),
  });
};

// Daftar garansi
exports.daftar = (user) => Garansi.findAll({
  where: user.role === 'pelanggan'
    ? { pelangganId: user.id }
    : {},
  order: [['ID_garansi', 'DESC']],
});
