UPDATE "uploaded_documents"
SET "ocr_confidence" = 0.95
WHERE "ocr_confidence" IS NULL
  AND "ocr_status" = 'complete'::"OcrStatus"
  AND "extracted_text" IS NOT NULL;
