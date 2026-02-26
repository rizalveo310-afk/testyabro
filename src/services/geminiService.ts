import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

async function withRetry<T>(fn: () => Promise<T>, maxRetries: number = 5): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const errorMessage = err.message || "";
      if (errorMessage.includes("429") || errorMessage.toLowerCase().includes("quota")) {
        const waitTime = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.warn(`Quota exceeded. Retrying in ${Math.round(waitTime)}ms... (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export interface GenerationSegment {
  narrative: string;
  imagePrompt: string;
  scenePrompt: string;
}

export interface GenerationResult {
  segments: GenerationSegment[];
  voiceType: string;
  summaryPoints?: string[];
}

export interface IdeaFact {
  title: string;
  fact: string;
}

export async function generateContent(
  topic: string, 
  style: string = "Realistic", 
  count: number = 1,
  duration: number = 6,
  voiceType: string = "Male",
  url?: string
): Promise<GenerationResult> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const systemInstruction = `Anda adalah asisten kreatif profesional yang berfokus pada AKURASI FAKTA. 
  Hasilkan ${count} segmen kreatif yang saling berkesinambungan sebagai satu kesatuan video.
  
  PENTING: HASIL HARUS BERDASARKAN FAKTA NYATA, BUKAN FIKSI ATAU DONGENG.
  ${url ? 'TUGAS KHUSUS: Buka, baca, dan pelajari secara mendalam seluruh isi konten dari URL yang diberikan. Identifikasi poin-poin utama, fakta kunci, dan detail penting. Script (Narasi, Gambar, Adegan) HARUS merupakan representasi akurat dan setia dari informasi di dalam link tersebut.' : 'Gunakan informasi terbaru dan akurat dari pencarian web.'}
  
  ${url ? 'EKSTRAKSI POIN: Anda WAJIB mengekstrak minimal 5 poin kunci dari isi link tersebut sebagai ringkasan fakta sebelum membuat script.' : ''}

  STRUKTUR NARASI:
  - Segmen 1 (PEMBUKAAN): WAJIB dimulai dengan "HOOK" yang sangat menarik, mengejutkan, atau memancing rasa penasaran audiens agar mereka terus menonton. Hook harus tetap relevan dengan fakta yang dibahas.
  - Segmen Selanjutnya: Melanjutkan penjelasan fakta secara mendalam dan berkesinambungan.
  - Segmen Ketiga Terakhir (KESIMPULAN): WAJIB menyimpulkan inti pembahasan atau cerita yang telah disampaikan secara ringkas.
  - Segmen Kedua Terakhir (INTERAKSI & CTA): WAJIB memberikan pertanyaan interaktif kepada audiens mengenai topik yang dibahas dan diakhiri dengan Call to Action (CTA) "Follow akun ini".
  - Segmen Terakhir (PROMOSI KHUSUS): 
    * Narasi WAJIB berisi ajakan: "Buat teman-teman yang mau belajar bikin animasi kayak gini, bisa langsung klik link di bio ya. Tenang aja, bakal diajarin dari awal banget kalau belum paham." (atau kalimat serupa yang intinya mengajak belajar lewat link bio dan dibimbing dari nol).
    * Prompt Gambar WAJIB: "A young person seen from behind, looking at their smartphone screen which displays the Capcut video editing interface. The setting is a cozy bedroom with warm lighting. The visual style MUST strictly be ${style}."
    * Prompt Adegan: Menyesuaikan dengan prompt gambar tersebut dengan pergerakan natural.

  PENTING UNTUK KONSISTENSI:
  - Semua segmen harus memiliki latar belakang (background) dan setting yang KONSISTEN.
  - Tentukan satu tema lokasi utama dan pertahankan detail arsitektur, pencahayaan, dan atmosfer di setiap segmen agar tidak melompat-lompat.
  
  ATURAN NARASI:
  - Bahasa: Bahasa Indonesia.
  - Durasi: Harus bisa dibaca dalam ${duration} detik (sekitar ${duration * 2.5} kata).
  - Konten: Harus informatif, edukatif, dan berdasarkan data faktual ${url ? 'dari poin-poin kunci link yang dianalisa' : ''}.
  - LARANGAN: JANGAN gunakan identitas visual dalam kurung (misal: "Punch (monyet)") di sini. Gunakan nama asli saja tanpa penjelasan tambahan dalam kurung.
  
  ATURAN PROMPT GAMBAR:
  - Bahasa: Bahasa Inggris (English).
  - STRUKTUR: Kalimat pertama WAJIB menyebutkan style gambar yang dipilih yaitu: "${style}".
  - Gaya Visual: ${style}, Colorful, Vibrant, Highly Detailed, and "Busy".
  - Komposisi: Gunakan pengambilan gambar jarak jauh (Long Shot/Wide Shot). JANGAN zoom in.
  - IDENTIFIKASI KARAKTER: Hanya di bagian ini, jika narasi menyebutkan nama karakter (misal: "Punch"), Anda WAJIB menyertakan identitas visualnya dalam kurung di samping nama tersebut berdasarkan konteks narasi (misal: "Punch (monkey)", "Budi (young Indonesian man)"). Ini berlaku untuk semua nama yang muncul agar AI generator gambar tidak bingung.
  - KONTEN & AKTIVITAS: Deskripsikan objek utama sesuai narasi, namun WAJIB tambahkan berbagai aktivitas pendukung di latar belakang atau di sekitar objek utama agar suasana terasa "ramai", hidup, dan penuh detail (misal: orang berlalu-lalang, burung terbang, pedagang kaki lima, kendaraan, elemen alam yang bergerak, dll). Pastikan latar belakang tetap konsisten antar segmen.
  
  ATURAN PROMPT ADEGAN:
  - Bahasa: Bahasa Inggris (English).
  - Keselarasan Narasi: Deskripsikan aksi visual yang merupakan terjemahan langsung dari fakta dalam narasi.
  - DINAMIS & BERGERAK: Objek utama (manusia, hewan, kendaraan, atau elemen alam) WAJIB dalam keadaan bergerak aktif dengan KECEPATAN NORMAL. JANGAN biarkan objek diam atau statis. JANGAN gunakan efek slow motion (slomo). Deskripsikan pergerakan yang spesifik dan natural (misal: berjalan, terbang, ombak yang pecah, dedaunan tertiup angin).
  - LARANGAN: JANGAN gunakan identitas visual dalam kurung (misal: "Punch (monkey)") di sini. Gunakan nama asli saja tanpa penjelasan tambahan dalam kurung.
  - LARANGAN MUSIK: JANGAN menuliskan instruksi musik latar (background music) atau instrumen musik apa pun dalam prompt adegan. Fokus hanya pada aksi visual dan voiceover.
  - Konten: Tambahkan pergerakan kamera (misal: pan, tracking shot) untuk menambah dinamika visual. JANGAN gunakan pergerakan kamera yang terlalu lambat.
  - MANDATORY VISUAL CONSTRAINT: Karakter/objek HARUS memiliki mulut yang tertutup rapat dan TIDAK BOLEH ada gerakan mulut sama sekali (STRICT NO LIP-SYNC).
  - Format Akhir: Di bagian paling bawah prompt adegan, tambahkan teks: "Voiceover: ${voiceType} - [Isi Narasi Segmen Ini dalam Bahasa Indonesia]".
  
  Output harus dalam format JSON yang valid.`;

  const prompt = url 
    ? `[FRESH_ANALYSIS_ID: ${Date.now()}] BUKA DAN PELAJARI LINK INI DENGAN SEKSAMA: ${url}. Topik tambahan: ${topic}. 
    Abaikan analisa sebelumnya. Lakukan analisa baru sekarang.
    1. Identifikasi poin-poin fakta kunci dari isi link tersebut.
    2. Berdasarkan poin-poin tersebut, buat ${count} segmen script video (Narasi, Prompt Gambar, Prompt Adegan) yang sepenuhnya didasarkan pada isi link tersebut.`
    : `TUGAS: Lakukan pencarian web mendalam untuk topik: "${topic}". 
    Pastikan semua informasi dalam narasi adalah AKURAT, TERBARU, dan BERDASARKAN FAKTA NYATA. 
    Gunakan hasil pencarian Google Search untuk memverifikasi setiap detail. 
    Buat ${count} segmen faktual dengan durasi narasi ${duration}s.`;

  const response = await withRetry(() => ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      tools: url ? [{ urlContext: {} }] : [{ googleSearch: {} }],
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar poin-poin kunci hasil analisa link (hanya jika ada URL)."
          },
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                narrative: { type: Type.STRING, description: "Narasi dalam Bahasa Indonesia." },
                imagePrompt: { type: Type.STRING, description: "Image prompt in English (Long shot, no zoom)." },
                scenePrompt: { type: Type.STRING, description: "Scene prompt in English with movement." }
              },
              required: ["narrative", "imagePrompt", "scenePrompt"]
            },
            description: `Daftar ${count} segmen kreatif.`
          }
        },
        required: ["segments"],
      },
    },
  }));

  const text = response.text;
  if (!text) {
    throw new Error("Tidak ada respon dari Gemini");
  }

  const parsed = JSON.parse(text.trim());
  return {
    segments: parsed.segments,
    voiceType: voiceType,
    summaryPoints: parsed.summaryPoints
  };
}

export async function generateIdeaFacts(category: string): Promise<IdeaFact[]> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const response = await withRetry(() => ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `TUGAS: Lakukan pencarian web mendalam untuk memberikan 3 ide unik dan fakta menarik tentang kategori: "${category}". 
    Kategori bisa berupa Sejarah Indonesia, Cerita Horor Kisah Nyata, Desa Unik Indonesia, dll.
    WAJIB gunakan Google Search untuk memastikan fakta ini benar, akurat, dan bukan karangan.
    Output harus dalam Bahasa Indonesia.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Judul ide atau lokasi." },
            fact: { type: Type.STRING, description: "Fakta unik atau ringkasan cerita." },
          },
          required: ["title", "fact"],
        },
      },
    },
  }));

  const text = response.text;
  if (!text) return [];
  return JSON.parse(text.trim());
}

export async function analyzeLink(url: string): Promise<string[]> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const response = await withRetry(() => ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `[FRESH_ANALYSIS_ID: ${Date.now()}] BUKA DAN PELAJARI LINK INI: ${url}. 
    Identifikasi minimal 5 poin fakta kunci dari isi link tersebut.
    Output harus dalam format JSON array of strings.`,
    config: {
      tools: [{ urlContext: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  }));

  const text = response.text;
  if (!text) return [];
  return JSON.parse(text.trim());
}

export async function generateImage(
  prompt: string,
  aspectRatio: string = "1:1"
): Promise<string> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const response = await withRetry(() => ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          text: prompt,
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: aspectRatio as any,
      },
    },
  }));

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const base64EncodeString: string = part.inlineData.data;
      return `data:image/png;base64,${base64EncodeString}`;
    }
  }

  throw new Error("Gagal menghasilkan gambar");
}
