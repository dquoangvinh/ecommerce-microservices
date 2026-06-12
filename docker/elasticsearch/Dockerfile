FROM docker.elastic.co/elasticsearch/elasticsearch:9.2.5

# Install ICU analysis plugin for Vietnamese text search
# Provides: icu_tokenizer (Unicode-aware word segmentation)
#           icu_folding (diacritics removal: "Điện thoại" → "dien thoai")
RUN bin/elasticsearch-plugin install --batch analysis-icu
