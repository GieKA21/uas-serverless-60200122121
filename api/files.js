import { createClient } from '@supabase/supabase-js';

function getSupabase() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Environment variable Supabase belum dikonfigurasi.');
  }
  return createClient(supabaseUrl, supabaseKey);
}

export async function GET() {
  try {
    const bucketName = process.env.SUPABASE_BUCKET || 'praktikum-files';
    const supabase = getSupabase();

    const { data, error } = await supabase.storage.from(bucketName).list('', {
      limit: 50,
      sortBy: { column: 'created_at', order: 'desc' },
    });

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const files = (data || [])
      .filter((item) => item.id !== null)
      .map((item) => {
        const { data: pub } = supabase.storage.from(bucketName).getPublicUrl(item.name);
        return {
          name: item.name,
          size: item.metadata?.size ?? 0,
          mimetype: item.metadata?.mimetype ?? 'unknown',
          createdAt: item.created_at,
          publicUrl: pub.publicUrl,
        };
      });

    return Response.json({ bucket: bucketName, total: files.length, files });
  } catch (err) {
    console.error('List files error:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const bucketName = process.env.SUPABASE_BUCKET || 'praktikum-files';
    const { searchParams } = new URL(request.url);
    const name = searchParams.get('name');

    if (!name) {
      return Response.json({ error: 'Parameter query ?name= wajib diisi.' }, { status: 400 });
    }

    const supabase = getSupabase();
    const { error } = await supabase.storage.from(bucketName).remove([name]);

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({ message: `Berkas '${name}' berhasil dihapus.` });
  } catch (err) {
    console.error('Delete file error:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
