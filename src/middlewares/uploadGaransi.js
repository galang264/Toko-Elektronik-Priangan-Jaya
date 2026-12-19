const multer = require('multer');
const path = require('path');
const fs = require('fs');

const folder = path.join(process.cwd(), 'uploads', 'garansi');

if (!fs.existsSync(folder)) {
  fs.mkdirSync(folder, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, folder);
  },

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const namaFile = `garansi-${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;

    cb(null, namaFile);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Bukti harus berupa JPG, PNG, atau WEBP'));
  }
};

module.exports = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});