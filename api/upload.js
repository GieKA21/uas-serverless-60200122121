import { createClient } from '@supabase/supabase-js';

// Tantangan bonus: hanya gambar PNG/JPG dan dokumen PDF yang diizinkan.
const ALLOWED_TYPES = {
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'application/pdf': ['pdf'],
};

export async function POST(request) {
  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucketName = process.env.SUPABASE_BUCKET || 'praktikum-files';

    if (!supabaseUrl || !supabaseKey) {
      return Response.json(
        { error: 'Environment variable Supabase belum dikonfigurasi.' },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const uploaderRaw = (formData.get('uploader') || 'praktikan').toString();
    const uploader = uploaderRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30) || 'praktikan';

    if (!file || typeof file === 'string') {
      return Response.json({ error: 'Berkas wajib dipilih sebelum upload.' }, { status: 400 });
    }

    // Batas payload Vercel Serverless Function standar adalah 4.5 MB
    if (file.size > 4 * 1024 * 1024) {
      return Response.json({ error: 'Ukuran berkas melebihi batas maksimal 4 MB.' }, { status: 413 });
    }

    // Validasi tipe berkas di sisi server (MIME type dan ekstensi harus sesuai)
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    const allowedExtensions = ALLOWED_TYPES[file.type];
    if (!allowedExtensions || !allowedExtensions.includes(extension)) {
      return Response.json(
        { error: 'Tipe berkas tidak diizinkan. Hanya .png, .jpg/.jpeg, dan .pdf yang diterima.' },
        { status: 415 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectName = `${Date.now()}-${uploader}-${safeName}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(objectName, fileBuffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (error) {
      console.error('Supabase upload error:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from(bucketName).getPublicUrl(data.path);

    return Response.json(
      {
        message: 'Berkas berhasil diunggah ke Object Storage.',
        path: data.path,
        publicUrl: pub.publicUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Upload handler error:', err);
    return Response.json({ error: 'Terjadi kesalahan internal pada server.' }, { status: 500 });
  }
}
