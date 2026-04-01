const express = require('express');
const { Pool } = require('pg');
const multer = require('multer');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── 1. إعدادات قاعدة البيانات (الربط السحابي) ──
// في Railway، نستخدم DATABASE_URL الذي يتم حقنه تلقائياً
const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  // يستخدم الرابط السحابي إذا وجد، وإلا يعود للاعدادات المحلية للتجربة
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:sameer@localhost:5432/Capture',
  ssl: isProduction ? { rejectUnauthorized: false } : false
});

const upload = multer({ storage: multer.memoryStorage() });

// ══════════════════════════════════════════════════
// POST /api/capture ── استقبال وحفظ البيانات
// ══════════════════════════════════════════════════
app.post('/api/capture', upload.single('photo'), async (req, res) => {
  try {
    const { longitude, latitude, date, time } = req.body;
    console.log('📥 استلام بيانات:', { longitude, latitude, date, time });

    await pool.query(
      `INSERT INTO public.capture 
        ("longitude", "Latitude", "Data", "time", "capture_datetime")
       VALUES ($1, $2, $3, $4, NOW())`,
      [longitude, latitude, date, time]
    );

    res.json({ success: true, message: 'تم الحفظ بنجاح ✅' });
  } catch (err) {
    console.error('❌ خطأ في الحفظ:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /api/capture ── استرجاع السجلات للداشبورد
// ══════════════════════════════════════════════════
app.get('/api/capture', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT "ID", "longitude", "Latitude", "Data", "time", "capture_datetime"
       FROM public.capture
       ORDER BY "ID" ASC`
    );
    res.json({ success: true, data: result.rows, total: result.rowCount });
  } catch (err) {
    console.error('❌ خطأ في الاسترجاع:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /api/capture/stats ── إحصائيات
// ══════════════════════════════════════════════════
app.get('/api/capture/stats', async (req, res) => {
  try {
    const total = await pool.query('SELECT COUNT(*) FROM public.capture');
    const byDate = await pool.query(`
      SELECT "Data"::text AS date, COUNT(*) AS count
      FROM public.capture
      GROUP BY "Data"
      ORDER BY "Data"
    `);

    res.json({
      success: true,
      total: parseInt(total.rows[0].count),
      byDate: byDate.rows,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /health ── فحص الاتصال (مهم لـ Railway Healthcheck)
// ══════════════════════════════════════════════════
app.get('/health', (req, res) => {
  res.json({ status: 'ok', environment: isProduction ? 'production' : 'development' });
});

// ══════════════════════════════════════════════════
// ── 2. إعدادات التشغيل الحيوية لـ Railway ──
// ══════════════════════════════════════════════════
const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`🌐 Accessible at http://0.0.0.0:${PORT}`);
});
