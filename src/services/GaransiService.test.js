
jest.mock('../models', () => ({
    Garansi: {
        create: jest.fn(),
        findOne: jest.fn(),
        findByPk: jest.fn(),
        findAll: jest.fn()
    },
    Transaksi: {
        findByPk: jest.fn()
    }
}));

const { Garansi, Transaksi } = require('../models');
const GaransiService = require('./GaransiService');

describe('Pengujian GaransiService', () => {

    let transaksi;
    let garansi;

    const dataPengajuan = {
        pelangganId: 2,
        transaksiId: 100,
        keluhan: 'Produk mengalami kerusakan',
        buktiKerusakan: 'uploads/bukti.jpg'
    };

    const dataKlaim = {
        id: 1,
        keputusan: 'disetujui',
        catatanKaryawan: 'Garansi disetujui'
    };

    beforeEach(() => {
        jest.clearAllMocks();

        transaksi = {
            ID_transaksi: 100,
            pelangganId: 2,
            status: 'lunas'
        };

        garansi = {
            ID_garansi: 1,
            transaksiId: 100,
            pelangganId: 2,
            tanggal_mulai: new Date('2026-01-01'),
            tanggal_akhir: new Date('2027-01-01'),
            status: 'aktif',
            status_pengajuan: 'menunggu',
            keluhan: 'Produk mengalami kerusakan',
            update: jest.fn().mockResolvedValue(true)
        };

        Transaksi.findByPk.mockResolvedValue(transaksi);
        Garansi.findOne.mockResolvedValue(null);
        Garansi.create.mockResolvedValue(garansi);
        Garansi.findByPk.mockResolvedValue(garansi);
        Garansi.findAll.mockResolvedValue([garansi]);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    // =====================================
    // 1. PENGUJIAN PENGAJUAN GARANSI
    // =====================================

    describe('ajukan()', () => {

        test('Positive: pelanggan berhasil mengajukan garansi', async () => {
            const hasil = await GaransiService.ajukan(dataPengajuan);

            expect(hasil).toBe(garansi);

            expect(Transaksi.findByPk).toHaveBeenCalledWith(100);

            expect(Garansi.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    transaksiId: 100,
                    pelangganId: 2,
                    status: 'aktif',
                    keluhan: 'Produk mengalami kerusakan',
                    bukti_kerusakan: 'uploads/bukti.jpg',
                    status_pengajuan: 'menunggu',
                    catatan_karyawan: null
                })
            );

            const data = Garansi.create.mock.calls[0][0];

            const selisihHari =
                (data.tanggal_akhir - data.tanggal_mulai) /
                86400000;

            expect(selisihHari).toBe(365);
        });

        test('Negative: ID transaksi tidak diisi', async () => {
            await expect(
                GaransiService.ajukan({
                    ...dataPengajuan,
                    transaksiId: null
                })
            ).rejects.toThrow('ID transaksi wajib diisi');
        });

        test('Negative: keluhan kosong', async () => {
            await expect(
                GaransiService.ajukan({
                    ...dataPengajuan,
                    keluhan: ''
                })
            ).rejects.toThrow(
                'Keluhan kerusakan wajib diisi'
            );
        });

        test('Negative: keluhan hanya berisi spasi', async () => {
            await expect(
                GaransiService.ajukan({
                    ...dataPengajuan,
                    keluhan: '   '
                })
            ).rejects.toThrow(
                'Keluhan kerusakan wajib diisi'
            );
        });

        test('Negative: bukti kerusakan tidak diunggah', async () => {
            await expect(
                GaransiService.ajukan({
                    ...dataPengajuan,
                    buktiKerusakan: null
                })
            ).rejects.toThrow(
                'Foto bukti kerusakan wajib diunggah'
            );
        });

        test('Negative: transaksi tidak ditemukan', async () => {
            Transaksi.findByPk.mockResolvedValue(null);

            await expect(
                GaransiService.ajukan(dataPengajuan)
            ).rejects.toThrow(
                'Transaksi tidak ditemukan'
            );
        });

        test('Negative: transaksi bukan milik pelanggan', async () => {
            transaksi.pelangganId = 5;

            await expect(
                GaransiService.ajukan(dataPengajuan)
            ).rejects.toThrow('Bukan transaksi Anda');
        });

        test('Edge case: ID pelanggan dalam bentuk string', async () => {
            const hasil = await GaransiService.ajukan({
                ...dataPengajuan,
                pelangganId: '2'
            });

            expect(hasil).toBe(garansi);
        });

        test('Negative: transaksi belum lunas', async () => {
            transaksi.status = 'pending';

            await expect(
                GaransiService.ajukan(dataPengajuan)
            ).rejects.toThrow('Transaksi belum lunas');
        });

        test('Negative: garansi untuk transaksi sudah ada', async () => {
            Garansi.findOne.mockResolvedValue(garansi);

            await expect(
                GaransiService.ajukan(dataPengajuan)
            ).rejects.toThrow(
                'Garansi untuk transaksi ini sudah ada'
            );

            expect(Garansi.create).not.toHaveBeenCalled();
        });

        test('Edge case: keluhan memiliki spasi di awal dan akhir', async () => {
            await GaransiService.ajukan({
                ...dataPengajuan,
                keluhan: '  Produk rusak  '
            });

            expect(Garansi.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    keluhan: 'Produk rusak'
                })
            );
        });

    });

    // =====================================
    // 2. PENGUJIAN KLAIM GARANSI
    // =====================================

    describe('klaim()', () => {

        test('Positive: pengajuan garansi berhasil disetujui', async () => {
            const hasil = await GaransiService.klaim(dataKlaim);

            expect(hasil).toBe(true);

            expect(garansi.update).toHaveBeenCalledWith({
                status: 'diklaim',
                status_pengajuan: 'disetujui',
                catatan_karyawan: 'Garansi disetujui'
            });
        });

        test('Positive: pengajuan disetujui tanpa catatan', async () => {
            const hasil = await GaransiService.klaim({
                id: 1,
                keputusan: 'disetujui'
            });

            expect(hasil).toBe(true);

            expect(garansi.update).toHaveBeenCalledWith({
                status: 'diklaim',
                status_pengajuan: 'disetujui',
                catatan_karyawan: 'Pengajuan garansi disetujui.'
            });
        });

        test('Positive: klaim berhasil ditolak dengan alasan', async () => {
            const hasil = await GaransiService.klaim({
                id: 1,
                keputusan: 'ditolak',
                catatanKaryawan: 'Kerusakan akibat kelalaian'
            });

            expect(hasil).toBe(true);

            expect(garansi.update).toHaveBeenCalledWith({
                status: 'aktif',
                status_pengajuan: 'ditolak',
                catatan_karyawan: 'Kerusakan akibat kelalaian'
            });
        });

        test('Negative: garansi tidak ditemukan', async () => {
            Garansi.findByPk.mockResolvedValue(null);

            await expect(
                GaransiService.klaim(dataKlaim)
            ).rejects.toThrow(
                'Garansi tidak ditemukan'
            );
        });

        test('Negative: pengajuan sudah disetujui sebelumnya', async () => {
            garansi.status_pengajuan = 'disetujui';

            await expect(
                GaransiService.klaim(dataKlaim)
            ).rejects.toThrow(
                'Pengajuan sudah diproses'
            );
        });

        test('Negative: pengajuan sudah ditolak sebelumnya', async () => {
            garansi.status_pengajuan = 'ditolak';

            await expect(
                GaransiService.klaim(dataKlaim)
            ).rejects.toThrow(
                'Pengajuan sudah diproses'
            );
        });

        test('Negative: keputusan tidak valid', async () => {
            await expect(
                GaransiService.klaim({
                    id: 1,
                    keputusan: 'pending'
                })
            ).rejects.toThrow(
                'Keputusan harus disetujui atau ditolak'
            );
        });

        test('Negative: penolakan tanpa alasan', async () => {
            await expect(
                GaransiService.klaim({
                    id: 1,
                    keputusan: 'ditolak',
                    catatanKaryawan: ''
                })
            ).rejects.toThrow(
                'Alasan penolakan wajib diisi'
            );

            expect(garansi.update).not.toHaveBeenCalled();
        });

        test('Negative: penolakan dengan catatan hanya spasi', async () => {
            await expect(
                GaransiService.klaim({
                    id: 1,
                    keputusan: 'ditolak',
                    catatanKaryawan: '   '
                })
            ).rejects.toThrow(
                'Alasan penolakan wajib diisi'
            );
        });

        test('Edge case: status pengajuan masih diproses', async () => {
            garansi.status_pengajuan = 'diproses';

            const hasil = await GaransiService.klaim({
                id: 1,
                keputusan: 'disetujui'
            });

            expect(hasil).toBe(true);

            expect(garansi.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: 'diklaim',
                    status_pengajuan: 'disetujui'
                })
            );
        });

        test('Edge case: catatan persetujuan memiliki spasi', async () => {
            await GaransiService.klaim({
                id: 1,
                keputusan: 'disetujui',
                catatanKaryawan: '  Disetujui  '
            });

            expect(garansi.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    catatan_karyawan: 'Disetujui'
                })
            );
        });

        test('Negative: garansi sudah kadaluarsa', async () => {
            jest.useFakeTimers();

            jest.setSystemTime(new Date('2026-12-22T12:00:00'));

            garansi.tanggal_akhir = new Date('2026-12-20');

            await expect(
                GaransiService.klaim(dataKlaim)
            ).rejects.toThrow('Garansi sudah kadaluarsa');

            expect(garansi.update).toHaveBeenCalledWith({
                status: 'kadaluarsa',
                status_pengajuan: 'ditolak',
                catatan_karyawan: 'Masa garansi sudah berakhir.'
            });
        });

        test('Edge case: klaim pada hari terakhir masa garansi', async () => {
            jest.useFakeTimers();

            jest.setSystemTime(new Date('2026-12-20T12:00:00'));

            garansi.tanggal_akhir = new Date('2026-12-20');

            const hasil = await GaransiService.klaim({
                id: 1,
                keputusan: 'disetujui'
            });

            expect(hasil).toBe(true);

            expect(garansi.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: 'diklaim'
                })
            );
        });

    });

    // =====================================
    // 3. PENGUJIAN DAFTAR GARANSI
    // =====================================

    describe('daftar()', () => {

        test('Positive: pelanggan melihat daftar garansinya sendiri', async () => {
            const hasil = await GaransiService.daftar({
                id: 2,
                role: 'pelanggan'
            });

            expect(hasil).toEqual([garansi]);

            expect(Garansi.findAll).toHaveBeenCalledWith({
                where: {
                    pelangganId: 2
                },
                order: [['ID_garansi', 'DESC']]
            });
        });

        test('Positive: Owner dapat melihat semua garansi', async () => {
            const hasil = await GaransiService.daftar({
                id: 1,
                role: 'owner'
            });

            expect(hasil).toEqual([garansi]);

            expect(Garansi.findAll).toHaveBeenCalledWith({
                where: {},
                order: [['ID_garansi', 'DESC']]
            });
        });

        test('Positive: karyawan dapat melihat semua garansi', async () => {
            const hasil = await GaransiService.daftar({
                id: 3,
                role: 'karyawan'
            });

            expect(hasil).toEqual([garansi]);

            expect(Garansi.findAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {}
                })
            );
        });

        test('Edge case: daftar garansi kosong', async () => {
            Garansi.findAll.mockResolvedValue([]);

            const hasil = await GaransiService.daftar({
                id: 2,
                role: 'pelanggan'
            });

            expect(hasil).toEqual([]);
        });

    });

});

