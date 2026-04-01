const express = require('express');
const { Pool } = require('pg');
const multer = require('multer');
const cors = require('cors');

const app = express();
app.use(cors()); // السماح للتطبيق بالتواصل مع الخادم
app.use(express.json());

// ── إعدادات قاعدة البيانات ──
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'Capture',      // اسم قاعدة البيانات
  user: 'postgres',         // اسم المستخدم
  password: 'sameer'        // كلمة مرور PostgreSQL
});

const upload = multer({ storage: multer.memoryStorage() });

// ══════════════════════════════════════════════════
// POST /api/capture  ── استقبال وحفظ البيانات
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
    console.error('❌ خطأ:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /api/capture  ── استرجاع كل السجلات للداشبورد
// ══════════════════════════════════════════════════
app.get('/api/capture', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
         "ID"               AS "ID",
         "longitude"        AS "longitude",
         "Latitude"         AS "Latitude",
         "Data"             AS "Data",
         "time"             AS "time",
         "capture_datetime" AS "capture_datetime"
       FROM public.capture
       ORDER BY "ID" ASC`
    );

    console.log(`📤 إرسال ${result.rowCount} سجل للداشبورد`);
    res.json({ success: true, data: result.rows, total: result.rowCount });

  } catch (err) {
    console.error('❌ خطأ في الاسترجاع:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /api/capture/stats  ── إحصائيات للداشبورد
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

    const byHour = await pool.query(`
      SELECT EXTRACT(HOUR FROM "time") AS hour, COUNT(*) AS count
      FROM public.capture
      GROUP BY EXTRACT(HOUR FROM "time")
      ORDER BY hour
    `);

    res.json({
      success: true,
      total:  parseInt(total.rows[0].count),
      byDate: byDate.rows,
      byHour: byHour.rows,
    });

  } catch (err) {
    console.error('❌ خطأ في الإحصائيات:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ══════════════════════════════════════════════════
// GET /health  ── فحص الاتصال
// ══════════════════════════════════════════════════
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'الخادم يعمل ✅' });
});

// ══════════════════════════════════════════════════
app.listen(3000, () => {
  console.log('🚀 الخادم يعمل على: http://localhost:3000');
  console.log('📊 الداشبورد API: GET  http://localhost:3000/api/capture');
  console.log('📥 استقبال البيانات: POST http://localhost:3000/api/capture');
});
