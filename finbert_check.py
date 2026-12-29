from transformers import pipeline
clf = pipeline("text-classification", model="ProsusAI/finbert", top_k=None)
for text, sign in [("The company reported record profit and raised its guidance.", 1),
                   ("Shares plunged after the firm warned of heavy losses.", -1)]:
    p = {x["label"]: x["score"] for x in clf([text])[0]}
    assert (p["positive"] - p["negative"]) * sign > 0.5, f"FinBERT salah menilai: {text} {p}"
print("FinBERT aktif dan lolos uji")
