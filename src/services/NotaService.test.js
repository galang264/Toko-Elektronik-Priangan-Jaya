
jest.mock('../models', () => ({
    Transaksi: {
        findByPk: jest.fn()
    },
    DetailTransaksi: jest.fn(),
    Produk: jest.fn(),
    Pembayaran: jest.fn(),
    Nota: {
        findOrCreate: jest.fn()
    },
    User: jest.fn()
}));

const {
    Transaksi,
    Nota
} = require('../models');

const NotaService = require('./NotaService');

describe('Pengujian NotaService', () => {

    let transaksi;
    let nota;
    let transaksiLengkap;

    beforeEach(() => {
        jest.clearAllMocks();

        transaksi = {
            ID_transaksi: 100,
            status: 'lunas',
            total_harga: 150000
        };

        nota = {
            ID_nota: 1,
            transaksiId: 100
        };

        transaksiLengkap = {
            ID_transaksi: 100,
            status: 'lunas',
            total_harga: 150000,
            detail: [],
            Pembayaran: {},
            pelanggan: { nama: 'Pelanggan Test' },
            karyawan: { nama: 'Karyawan Test' }
        };

        Transaksi.findByPk
            .mockResolvedValueOnce(transaksi)
            .mockResolvedValueOnce(transaksiLengkap);

        Nota.findOrCreate.mockResolvedValue([nota, true]);
    });

    // =====================================
    // PENGUJIAN CETAK NOTA
    // =====================================

    describe('cetak()', () => {

        test('Positive: berhasil mencetak nota transaksi lunas', async () => {
            const hasil = await NotaService.cetak(100);

            expect(hasil).toEqual({
                nota,
                transaksi: transaksiLengkap
            });

            expect(Transaksi.findByPk).toHaveBeenCalledTimes(2);

            expect(Nota.findOrCreate).toHaveBeenCalledWith({
                where: { transaksiId: 100 }
            });
        });

        test('Negative: transaksi tidak ditemukan', async () => {
            Transaksi.findByPk.mockReset();
            Transaksi.findByPk.mockResolvedValue(null);

            await expect(
                NotaService.cetak(999)
            ).rejects.toThrow('Transaksi tidak ditemukan');

            expect(Nota.findOrCreate).not.toHaveBeenCalled();
        });

        test('Negative: transaksi belum lunas', async () => {
            Transaksi.findByPk.mockReset();

            Transaksi.findByPk.mockResolvedValue({
                ID_transaksi: 100,
                status: 'pending'
            });

            await expect(
                NotaService.cetak(100)
            ).rejects.toThrow('Transaksi belum lunas');

            expect(Nota.findOrCreate).not.toHaveBeenCalled();
        });

        test('Negative: transaksi dibatalkan', async () => {
            Transaksi.findByPk.mockReset();

            Transaksi.findByPk.mockResolvedValue({
                ID_transaksi: 100,
                status: 'dibatalkan'
            });

            await expect(
                NotaService.cetak(100)
            ).rejects.toThrow('Transaksi belum lunas');
        });

        test('Edge case: nota sudah pernah dibuat', async () => {
            const notaLama = {
                ID_nota: 5,
                transaksiId: 100
            };

            Nota.findOrCreate.mockResolvedValueOnce([
                notaLama,
                false
            ]);

            const hasil = await NotaService.cetak(100);

            expect(hasil.nota).toBe(notaLama);
            expect(hasil.transaksi).toBe(transaksiLengkap);
        });

        test('Edge case: ID transaksi berupa string', async () => {
            const hasil = await NotaService.cetak('100');

            expect(hasil.nota).toBe(nota);
            expect(Nota.findOrCreate).toHaveBeenCalledWith({
                where: { transaksiId: '100' }
            });
        });

        test('Negative: transaksi kedua tidak ditemukan', async () => {
            Transaksi.findByPk
                .mockReset()
                .mockResolvedValueOnce(transaksi)
                .mockResolvedValueOnce(null);

            await expect(
                NotaService.cetak(100)
            ).resolves.toEqual({
                nota,
                transaksi: null
            });
        });

    });

});
