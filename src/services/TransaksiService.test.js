
jest.mock('../models', () => ({
    sequelize: {
        transaction: jest.fn()
    },
    Transaksi: {
        create: jest.fn(),
        findByPk: jest.fn(),
        findAll: jest.fn()
    },
    DetailTransaksi: {
        create: jest.fn(),
        sum: jest.fn()
    },
    Produk: {
        findByPk: jest.fn()
    },
    Pembayaran: {
        create: jest.fn()
    },
    Nota: {},
    User: {
        findByPk: jest.fn()
    }
}));

const {
    sequelize,
    Transaksi,
    DetailTransaksi,
    Produk,
    Pembayaran,
    User
} = require('../models');

const TransaksiService = require('./TransaksiService');

describe('Pengujian TransaksiService', () => {

    let trx;
    let produk;
    let transactionMock;

    const dataOnline = {
        pelangganId: 2,
        items: [
            { produkId: 1, jumlah: 2 }
        ],
        nama_penerima: 'Muhammad Faza',
        no_hp: '081234567890',
        alamat_pengiriman: 'Jalan Raya Bandung Nomor 123',
        metode_pembayaran: 'BCA'
    };

    const dataKaryawan = {
        karyawanId: 3,
        items: [
            { produkId: 1, jumlah: 2 }
        ]
    };

    const pelanggan = {
        ID_user: 2,
        role: 'pelanggan'
    };

    beforeEach(() => {
        jest.clearAllMocks();

        transactionMock = {
            LOCK: {
                UPDATE: 'UPDATE_LOCK'
            }
        };

        // Mock transaksi
        trx = {
            ID_transaksi: 100,
            pelangganId: 2,
            update: jest.fn().mockResolvedValue(true)
        };

        // Mock produk
        produk = {
            ID_produk: 1,
            nama_produk: 'Laptop Asus',
            harga: 5000000,
            stok: 10,
            update: jest.fn().mockResolvedValue(true)
        };

        // Mock database transaction
        sequelize.transaction.mockImplementation(
            async (callback) => callback(transactionMock)
        );

        Transaksi.create.mockResolvedValue(trx);

        User.findByPk.mockResolvedValue(pelanggan);

        Produk.findByPk.mockResolvedValue(produk);

        DetailTransaksi.create.mockResolvedValue(true);

        Pembayaran.create.mockResolvedValue(true);
    });

    // =====================================
    // 1. PENGUJIAN MEMBUAT TRANSAKSI
    // =====================================

    describe('buat()', () => {

        test('Positive: pelanggan berhasil melakukan checkout online', async () => {
            const hasil = await TransaksiService.buat(dataOnline);

            expect(hasil).toBe(trx);

            expect(Transaksi.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: 'pending',
                    pelangganId: 2,
                    karyawanId: null,
                    nama_penerima: 'Muhammad Faza',
                    no_hp: '081234567890',
                    alamat_pengiriman: 'Jalan Raya Bandung Nomor 123'
                }),
                { transaction: transactionMock }
            );

            expect(Pembayaran.create).toHaveBeenCalledWith({
                transaksiId: 100,
                metode_pembayaran: 'BCA',
                jumlah_bayar: 0
            }, {
                transaction: transactionMock
            });
        });

        test('Positive: karyawan berhasil membuat transaksi', async () => {
            const hasil = await TransaksiService.buat(dataKaryawan);

            expect(hasil).toBe(trx);

            expect(Transaksi.create).toHaveBeenCalled();

            expect(Pembayaran.create).not.toHaveBeenCalled();

            expect(User.findByPk).not.toHaveBeenCalled();
        });

        test('Negative: identitas pembuat transaksi tidak valid', async () => {
            await expect(
                TransaksiService.buat({
                    items: [{ produkId: 1, jumlah: 1 }]
                })
            ).rejects.toThrow(
                'Identitas pembuat transaksi tidak valid'
            );
        });

        test('Negative: nama penerima kosong', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataOnline,
                    nama_penerima: ''
                })
            ).rejects.toThrow('Nama penerima wajib diisi');
        });

        test('Negative: nama penerima kurang dari 3 karakter', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataOnline,
                    nama_penerima: 'Fa'
                })
            ).rejects.toThrow('Nama penerima wajib diisi');
        });

        test('Negative: nomor HP tidak valid', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataOnline,
                    no_hp: 'abc123'
                })
            ).rejects.toThrow('Nomor HP tidak valid');
        });

        test('Negative: alamat pengiriman tidak lengkap', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataOnline,
                    alamat_pengiriman: 'Bandung'
                })
            ).rejects.toThrow(
                'Alamat pengiriman wajib diisi dengan lengkap'
            );
        });

        test('Negative: metode pembayaran tidak valid', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataOnline,
                    metode_pembayaran: 'PAYPAL'
                })
            ).rejects.toThrow(
                'Metode pembayaran tidak valid'
            );
        });

        test('Negative: keranjang belanja kosong', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataKaryawan,
                    items: []
                })
            ).rejects.toThrow(
                'Keranjang belanja masih kosong'
            );
        });

        test('Negative: items bukan array', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataKaryawan,
                    items: 'Laptop'
                })
            ).rejects.toThrow(
                'Keranjang belanja masih kosong'
            );
        });

        test('Negative: ID produk tidak valid', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataKaryawan,
                    items: [
                        { produkId: 0, jumlah: 1 }
                    ]
                })
            ).rejects.toThrow('ID produk tidak valid');
        });

        test('Negative: jumlah produk tidak valid', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataKaryawan,
                    items: [
                        { produkId: 1, jumlah: 0 }
                    ]
                })
            ).rejects.toThrow(
                'Jumlah produk harus lebih dari 0'
            );
        });

        test('Negative: jumlah produk bukan bilangan bulat', async () => {
            await expect(
                TransaksiService.buat({
                    ...dataKaryawan,
                    items: [
                        { produkId: 1, jumlah: 1.5 }
                    ]
                })
            ).rejects.toThrow(
                'Jumlah produk harus lebih dari 0'
            );
        });

        test('Negative: pelanggan tidak ditemukan', async () => {
            User.findByPk.mockResolvedValue(null);

            await expect(
                TransaksiService.buat(dataOnline)
            ).rejects.toThrow(
                'Pelanggan tidak ditemukan'
            );
        });

        test('Negative: akun bukan pelanggan', async () => {
            User.findByPk.mockResolvedValue({
                ID_user: 2,
                role: 'karyawan'
            });

            await expect(
                TransaksiService.buat(dataOnline)
            ).rejects.toThrow(
                'Pelanggan tidak ditemukan'
            );
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                TransaksiService.buat(dataKaryawan)
            ).rejects.toThrow(
                'Produk 1 tidak ditemukan'
            );
        });

        test('Negative: stok produk tidak mencukupi', async () => {
            produk.stok = 1;

            await expect(
                TransaksiService.buat(dataKaryawan)
            ).rejects.toThrow(
                'Stok Laptop Asus tidak mencukupi'
            );
        });

        test('Edge case: jumlah pembelian sama dengan stok tersedia', async () => {
            produk.stok = 2;

            const hasil = await TransaksiService.buat({
                ...dataKaryawan,
                items: [
                    { produkId: 1, jumlah: 2 }
                ]
            });

            expect(hasil).toBe(trx);

            expect(produk.update).toHaveBeenCalledWith(
                { stok: 0 },
                { transaction: transactionMock }
            );
        });

        test('Edge case: produk yang sama digabung dalam keranjang', async () => {
            const hasil = await TransaksiService.buat({
                ...dataKaryawan,
                items: [
                    { produkId: 1, jumlah: 2 },
                    { produkId: 1, jumlah: 3 }
                ]
            });

            expect(hasil).toBe(trx);

            expect(Produk.findByPk).toHaveBeenCalledTimes(1);

            expect(DetailTransaksi.create).toHaveBeenCalledWith({
                transaksiId: 100,
                produkId: 1,
                jumlah: 5,
                subtotal: 25000000
            }, {
                transaction: transactionMock
            });

            expect(produk.update).toHaveBeenCalledWith({
                stok: 5
            }, {
                transaction: transactionMock
            });
        });

        test('Edge case: checkout dengan metode pembayaran COD', async () => {
            const hasil = await TransaksiService.buat({
                ...dataOnline,
                metode_pembayaran: 'COD'
            });

            expect(hasil).toBe(trx);

            expect(Pembayaran.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    metode_pembayaran: 'COD',
                    jumlah_bayar: 0
                }),
                { transaction: transactionMock }
            );
        });

        test('Positive: total harga transaksi berhasil disimpan', async () => {
            await TransaksiService.buat(dataKaryawan);

            expect(trx.update).toHaveBeenCalledWith({
                total_harga: 10000000
            }, {
                transaction: transactionMock
            });
        });
    });

    // =====================================
    // 2. PENGUJIAN HITUNG TOTAL
    // =====================================

    describe('hitungTotal()', () => {

        test('Positive: berhasil menghitung total transaksi', async () => {
            DetailTransaksi.sum.mockResolvedValue(15000000);

            const hasil = await TransaksiService.hitungTotal(100);

            expect(hasil).toBe(15000000);

            expect(DetailTransaksi.sum).toHaveBeenCalledWith(
                'subtotal',
                expect.objectContaining({
                    where: { transaksiId: 100 }
                })
            );
        });

        test('Edge case: total transaksi bernilai nol', async () => {
            DetailTransaksi.sum.mockResolvedValue(0);

            const hasil = await TransaksiService.hitungTotal(100);

            expect(hasil).toBe(0);
        });

        test('Edge case: hasil penjumlahan null', async () => {
            DetailTransaksi.sum.mockResolvedValue(null);

            const hasil = await TransaksiService.hitungTotal(100);

            expect(hasil).toBe(0);
        });
    });

    // =====================================
    // 3. PENGUJIAN MELIHAT STATUS TRANSAKSI
    // =====================================

    describe('lihatStatus()', () => {

        test('Positive: transaksi berhasil ditemukan', async () => {
            Transaksi.findByPk.mockResolvedValue(trx);

            const hasil = await TransaksiService.lihatStatus(
                100,
                { id: 2, role: 'pelanggan' }
            );

            expect(hasil).toBe(trx);

            expect(Transaksi.findByPk).toHaveBeenCalledWith(
                100,
                expect.objectContaining({
                    include: expect.any(Array)
                })
            );
        });

        test('Negative: transaksi tidak ditemukan', async () => {
            Transaksi.findByPk.mockResolvedValue(null);

            await expect(
                TransaksiService.lihatStatus(
                    999,
                    { id: 2, role: 'pelanggan' }
                )
            ).rejects.toThrow(
                'Transaksi tidak ditemukan'
            );
        });

        test('Negative: pelanggan melihat transaksi milik orang lain', async () => {
            Transaksi.findByPk.mockResolvedValue({
                pelangganId: 5
            });

            await expect(
                TransaksiService.lihatStatus(
                    100,
                    { id: 2, role: 'pelanggan' }
                )
            ).rejects.toThrow(
                'Bukan transaksi Anda'
            );
        });

        test('Positive: Owner dapat melihat transaksi', async () => {
            Transaksi.findByPk.mockResolvedValue(trx);

            const hasil = await TransaksiService.lihatStatus(
                100,
                { id: 1, role: 'owner' }
            );

            expect(hasil).toBe(trx);
        });

        test('Edge case: ID pelanggan dalam bentuk string', async () => {
            Transaksi.findByPk.mockResolvedValue({
                pelangganId: 2
            });

            const hasil = await TransaksiService.lihatStatus(
                100,
                { id: '2', role: 'pelanggan' }
            );

            expect(hasil.pelangganId).toBe(2);
        });
    });

    // =====================================
    // 4. PENGUJIAN DAFTAR TRANSAKSI
    // =====================================

    describe('daftar()', () => {

        test('Positive: Owner berhasil melihat semua transaksi', async () => {
            Transaksi.findAll.mockResolvedValue([trx]);

            const hasil = await TransaksiService.daftar({
                id: 1,
                role: 'owner'
            });

            expect(hasil).toEqual([trx]);

            expect(Transaksi.findAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {},
                    order: [['ID_transaksi', 'DESC']]
                })
            );
        });

        test('Positive: pelanggan hanya melihat transaksinya sendiri', async () => {
            Transaksi.findAll.mockResolvedValue([trx]);

            const hasil = await TransaksiService.daftar({
                id: 2,
                role: 'pelanggan'
            });

            expect(hasil).toEqual([trx]);

            expect(Transaksi.findAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        pelangganId: 2
                    }
                })
            );
        });

        test('Edge case: daftar transaksi kosong', async () => {
            Transaksi.findAll.mockResolvedValue([]);

            const hasil = await TransaksiService.daftar({
                id: 1,
                role: 'owner'
            });

            expect(hasil).toEqual([]);
        });
    });

});
