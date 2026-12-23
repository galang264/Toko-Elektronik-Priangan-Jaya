
jest.mock('../models', () => ({
    Produk: {
        findAll: jest.fn(),
        findByPk: jest.fn(),
        create: jest.fn()
    }
}));

const { Produk } = require('../models');
const ProdukService = require('./ProdukService');

describe('Pengujian ProdukService', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    const dataProduk = {
        nama_produk: 'Laptop Asus',
        kategori: 'Laptop',
        harga: 7500000,
        stok: 10,
        deskripsi: 'Laptop untuk mahasiswa',
        gambar: 'laptop.jpg'
    };

    // 1. PENGUJIAN SEMUA PRODUK
    describe('semua()', () => {

        test('Positive: berhasil mengambil semua produk', async () => {
            Produk.findAll.mockResolvedValue([dataProduk]);

            const hasil = await ProdukService.semua();

            expect(hasil).toHaveLength(1);
            expect(Produk.findAll).toHaveBeenCalledWith({
                order: [['ID_produk', 'ASC']]
            });
        });

        test('Edge case: daftar produk kosong', async () => {
            Produk.findAll.mockResolvedValue([]);

            const hasil = await ProdukService.semua();

            expect(hasil).toEqual([]);
        });
    });

    // 2. PENGUJIAN DETAIL PRODUK
    describe('detail()', () => {

        test('Positive: produk ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(dataProduk);

            const hasil = await ProdukService.detail(1);

            expect(hasil).toEqual(dataProduk);
            expect(Produk.findByPk).toHaveBeenCalledWith(1);
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                ProdukService.detail(999)
            ).rejects.toThrow('Produk tidak ditemukan');
        });
    });

    // 3. PENGUJIAN TAMBAH PRODUK
    describe('tambah()', () => {

        test('Positive: berhasil menambahkan produk', async () => {
            Produk.create.mockResolvedValue(dataProduk);

            const hasil = await ProdukService.tambah(dataProduk);

            expect(hasil).toEqual(dataProduk);
            expect(Produk.create).toHaveBeenCalledWith(dataProduk);
        });

        test('Edge case: harga dan stok bernilai nol', async () => {
            const data = {
                nama_produk: 'Produk Gratis',
                harga: 0,
                stok: 0
            };

            Produk.create.mockResolvedValue(data);

            const hasil = await ProdukService.tambah(data);

            expect(hasil).toEqual(data);
        });

        test('Negative: nama produk kosong', () => {
            expect(() => ProdukService.tambah({
                nama_produk: '',
                harga: 100000
            })).toThrow('nama_produk wajib diisi');
        });

        test('Negative: harga bukan angka', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: 'mahal'
            })).toThrow('harga harus angka >= 0');
        });

        test('Negative: harga negatif', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: -1000
            })).toThrow('harga harus angka >= 0');
        });

        test('Negative: stok bukan bilangan bulat', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: 100000,
                stok: 2.5
            })).toThrow('stok harus bilangan bulat >= 0');
        });

        test('Negative: stok negatif', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: 100000,
                stok: -5
            })).toThrow('stok harus bilangan bulat >= 0');
        });

        test('Negative: deskripsi bukan teks', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: 100000,
                deskripsi: 123
            })).toThrow('deskripsi harus berupa teks');
        });

        test('Negative: gambar bukan teks', () => {
            expect(() => ProdukService.tambah({
                nama_produk: 'Laptop',
                harga: 100000,
                gambar: 123
            })).toThrow('gambar tidak valid');
        });
    });

    // 4. PENGUJIAN UBAH PRODUK
    describe('ubah()', () => {

        test('Positive: berhasil mengubah produk', async () => {
            const produk = {
                update: jest.fn().mockResolvedValue({
                    nama_produk: 'Laptop Lenovo'
                })
            };

            Produk.findByPk.mockResolvedValue(produk);

            const hasil = await ProdukService.ubah(1, {
                nama_produk: 'Laptop Lenovo'
            });

            expect(hasil.nama_produk).toBe('Laptop Lenovo');
            expect(produk.update).toHaveBeenCalledWith({
                nama_produk: 'Laptop Lenovo'
            });
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                ProdukService.ubah(999, {
                    nama_produk: 'Laptop Baru'
                })
            ).rejects.toThrow('Produk tidak ditemukan');
        });

        test('Negative: nama produk kosong', async () => {
            await expect(
                ProdukService.ubah(1, {
                    nama_produk: ''
                })
            ).rejects.toThrow('nama_produk wajib diisi');
        });

        test('Edge case: data perubahan kosong', async () => {
            const produk = {
                update: jest.fn().mockResolvedValue(true)
            };

            Produk.findByPk.mockResolvedValue(produk);

            await ProdukService.ubah(1, {});

            expect(produk.update).toHaveBeenCalledWith({});
        });
    });

    // 5. PENGUJIAN HAPUS PRODUK
    describe('hapus()', () => {

        test('Positive: berhasil menghapus produk', async () => {
            const produk = {
                destroy: jest.fn().mockResolvedValue(true)
            };

            Produk.findByPk.mockResolvedValue(produk);

            const hasil = await ProdukService.hapus(1);

            expect(hasil).toBe(true);
            expect(produk.destroy).toHaveBeenCalled();
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                ProdukService.hapus(999)
            ).rejects.toThrow('Produk tidak ditemukan');
        });
    });

    // 6. PENGUJIAN UBAH STOK
    describe('ubahStok()', () => {

        test('Positive: berhasil mengubah stok', async () => {
            const produk = {
                update: jest.fn().mockResolvedValue({
                    stok: 20
                })
            };

            Produk.findByPk.mockResolvedValue(produk);

            const hasil = await ProdukService.ubahStok(1, 20);

            expect(hasil.stok).toBe(20);
            expect(produk.update).toHaveBeenCalledWith({
                stok: 20
            });
        });

        test('Edge case: stok bernilai nol', async () => {
            const produk = {
                update: jest.fn().mockResolvedValue({
                    stok: 0
                })
            };

            Produk.findByPk.mockResolvedValue(produk);

            const hasil = await ProdukService.ubahStok(1, 0);

            expect(hasil.stok).toBe(0);
        });

        test('Negative: stok bukan bilangan bulat', async () => {
            await expect(
                ProdukService.ubahStok(1, 2.5)
            ).rejects.toThrow('stok harus bilangan bulat');
        });

        test('Negative: stok negatif', async () => {
            await expect(
                ProdukService.ubahStok(1, -5)
            ).rejects.toThrow('Stok tidak boleh negatif');
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                ProdukService.ubahStok(999, 10)
            ).rejects.toThrow('Produk tidak ditemukan');
        });
    });

});
