const TASK_STEPS = {
  coding: ["pahami kebutuhan dan batasan", "analisis kode atau rancangan", "jalankan pemeriksaan yang aman", "evaluasi hasil dan risiko"],
  research: ["rumuskan pertanyaan", "kumpulkan sumber", "periksa relevansi dan kredibilitas", "bandingkan bukti", "nyatakan ketidakpastian"],
  reasoning: ["identifikasi fakta dan asumsi", "pecah masalah menjadi bagian", "uji hubungan logis", "periksa kesimpulan"],
  creative: ["pahami tujuan dan format", "susun konsep", "hasilkan alternatif", "periksa kesesuaian instruksi"],
  conversation: ["pahami maksud", "susun jawaban", "periksa kejelasan"],
  general: ["pahami permintaan", "pilih kemampuan yang sesuai", "periksa hasil"]
};

export function createAutonomousPlan({ task, internalCapability = null, teacherConsultation = false }) {
  const category = task?.category || "general";
  return Object.freeze({
    owner: "NEILTzy Core",
    category,
    steps: [...(TASK_STEPS[category] || TASK_STEPS.general)],
    preferredExecution: internalCapability ? "internal" : "model_assisted",
    teacherConsultationRequested: Boolean(teacherConsultation),
    completionRequiresEvaluation: true
  });
}
