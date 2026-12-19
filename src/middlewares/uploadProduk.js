
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../public/uploads'));
    },

    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const namaFile = `produk-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

        cb(null, namaFile);
    }
});

const fileFilter = (req, file, cb) => {
    const tipeDiizinkan = [
        'image/jpeg',
        'image/png',
        'image/jpg',
        'image/webp'
    ];

    if (tipeDiizinkan.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Format gambar harus JPG, JPEG, PNG, atau WEBP'));
    }
};

const uploadProduk = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

module.exports = uploadProduk;
