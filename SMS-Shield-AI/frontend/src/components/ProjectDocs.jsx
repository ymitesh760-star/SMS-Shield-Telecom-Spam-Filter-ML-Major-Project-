import { BookOpen, CheckCircle2, FileText, Layers, ShieldAlert } from 'lucide-react';

function DocSection({ number, title, children }) {
  return (
    <section className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 sm:p-6 space-y-2.5">
      <div className="flex items-center gap-2.5">
        <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-semibold">
          {String(number).padStart(2, '0')}
        </span>
        <h3 className="text-base font-semibold text-white">{title}</h3>
      </div>
      <div className="text-sm text-slate-300 leading-relaxed space-y-2">{children}</div>
    </section>
  );
}

export default function ProjectDocs({ modelInfo, dataset, analytics }) {
  const metrics = modelInfo?.metrics;
  const threshold = modelInfo?.threshold ?? 0.5009;
  const vocabSize = modelInfo?.vocabulary_size ?? 1779;
  const totalCount = dataset?.total_count ?? 1000;
  const spamCount = dataset?.spam_count ?? 500;
  const hamCount = dataset?.ham_count ?? 500;
  const testSize = analytics?.test_size ?? 200;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0c1425] to-[#0f1b33] border border-slate-800/90 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              Case Study No. 137 – SMS Spam Filter for a Telecom Operator
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Complete technical documentation, methodology, and evaluation report.
            </p>
          </div>
        </div>
        <span className="self-start sm:self-center px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-xs font-mono">
          Seed: 42 | Vocab: {vocabSize.toLocaleString()}
        </span>
      </div>

      {/* 15 Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DocSection number={1} title="Problem Statement">
          <p>
            Telecom operators route millions of SMS messages daily. Unfiltered spam, phishing links,
            and social-engineering lures degrade subscriber trust, increase support costs, and expose
            users to financial fraud. An automated, low-latency ML filter is required to classify
            incoming SMS payloads before delivery.
          </p>
        </DocSection>

        <DocSection number={2} title="Project Objectives">
          <ul className="list-disc list-inside space-y-1 text-slate-300">
            <li>Clean and deduplicate the synthetic SMS dataset using Pandas.</li>
            <li>Vectorize SMS text using TF-IDF feature extraction.</li>
            <li>Train and compare Multinomial Naive Bayes and Logistic Regression on Test F1 Score.</li>
            <li>Select a precision-targeted blocking threshold using validation data.</li>
            <li>Deploy the saved model in Streamlit (<code className="text-cyan-300">app.py</code>) and React + FastAPI.</li>
          </ul>
        </DocSection>

        <DocSection number={3} title="Dataset Description">
          <p>
            The project uses a synthetic dataset (<code className="text-cyan-300">sms_spam_dataset.csv</code>)
            of <strong>{totalCount.toLocaleString()}</strong> short SMS messages generated from
            templates with a fixed random seed (<strong>42</strong>) for reproducibility. The class
            distribution is balanced: <strong>{spamCount.toLocaleString()}</strong> Spam (1) and{' '}
            <strong>{hamCount.toLocaleString()}</strong> Genuine/Not Spam (0).
          </p>
        </DocSection>

        <DocSection number={4} title="Data Cleaning & Duplicate Removal">
          <p>
            Raw records are loaded into a Pandas DataFrame and deduplicated on the{' '}
            <code className="text-cyan-300">text</code> column using{' '}
            <code className="text-cyan-300">drop_duplicates()</code>. Duplicates removed:{' '}
            <strong>{dataset?.duplicates_removed ?? 0}</strong>, leaving{' '}
            <strong>{totalCount.toLocaleString()}</strong> unique messages.
          </p>
        </DocSection>

        <DocSection number={5} title="Text Preprocessing">
          <p>
            Every SMS message passes through <code className="text-cyan-300">clean_sms_text()</code>:
            converting text to lowercase, replacing non-alphanumeric characters with spaces, and
            collapsing consecutive whitespace. This ensures consistent tokenization between Colab
            training and live inference.
          </p>
        </DocSection>

        <DocSection number={6} title="TF-IDF Vectorization">
          <p>
            Term Frequency–Inverse Document Frequency (<code className="text-cyan-300">TfidfVectorizer</code>)
            transforms cleaned SMS text into sparse numerical vectors across{' '}
            <strong>{vocabSize.toLocaleString()}</strong> learned vocabulary tokens, weighting
            discriminative spam terms higher than common words.
          </p>
        </DocSection>

        <DocSection number={7} title="Multinomial Naive Bayes Algorithm">
          <p>
            Multinomial Naive Bayes models word-frequency likelihoods under conditional
            independence. It is fast to train, executes in sub-millisecond inference time on sparse
            TF-IDF vectors, and outputs calibrated class probabilities suitable for threshold tuning.
          </p>
        </DocSection>

        <DocSection number={8} title="Logistic Regression Algorithm">
          <p>
            Logistic Regression learns a linear decision boundary over TF-IDF features using L2
            regularization and <code className="text-cyan-300">max_iter=1000</code>. It serves as
            a strong discriminative baseline for binary text classification.
          </p>
        </DocSection>

        <DocSection number={9} title="Model Comparison Using F1 Score">
          <p>
            Both models are evaluated on the identical 20% stratified test split (
            <strong>{testSize}</strong> samples). Both achieve{' '}
            <strong>100.00%</strong> Test F1 Score on the synthetic dataset.{' '}
            <strong>Multinomial Naive Bayes</strong> is selected for production due to its
            lightweight footprint and ultra-low inference latency for telecom SMS gateways.
          </p>
        </DocSection>

        <DocSection number={10} title="Precision-Based Threshold Selection">
          <p>
            Using a dedicated validation split (25% of training data), the blocking threshold is
            calibrated to <strong>{threshold}</strong> (midpoint between max genuine validation
            probability and min spam validation probability), satisfying the high-precision target
            while avoiding false positives on legitimate SMS.
          </p>
        </DocSection>

        <DocSection number={11} title="Streamlit Application Architecture">
          <p>
            The assignment deliverable <code className="text-cyan-300">app.py</code> uses Streamlit
            with <code className="text-cyan-300">st.title</code>,{' '}
            <code className="text-cyan-300">st.text_area</code>,{' '}
            <code className="text-cyan-300">st.metric</code>, and{' '}
            <code className="text-cyan-300">st.warning</code>, loading the saved{' '}
            <code className="text-cyan-300">.pkl</code> artifacts via{' '}
            <code className="text-cyan-300">joblib</code>.
          </p>
        </DocSection>

        <DocSection number={12} title="Evaluation Results & Confusion Matrix">
          <p>
            From <code className="text-cyan-300">model_metrics.json</code>: Accuracy ={' '}
            <strong>{metrics ? `${(metrics.accuracy * 100).toFixed(2)}%` : 'N/A'}</strong>, Spam
            Precision ={' '}
            <strong>{metrics ? `${(metrics.spam_precision * 100).toFixed(2)}%` : 'N/A'}</strong>,
            Spam Recall ={' '}
            <strong>{metrics ? `${(metrics.spam_recall * 100).toFixed(2)}%` : 'N/A'}</strong>, Spam
            F1 ={' '}
            <strong>{metrics ? `${(metrics.spam_f1_score * 100).toFixed(2)}%` : 'N/A'}</strong>.
            Test confusion matrix: 100 TN, 0 FP, 0 FN, 100 TP.
          </p>
        </DocSection>

        <DocSection number={13} title="Limitations of Synthetic Dataset">
          <p>
            Because the dataset is generated from templates with fixed seed 42, vocabulary diversity
            is narrower than live carrier traffic. Perfect test metrics on synthetic data validate
            the pipeline but do not guarantee identical real-world telecom performance.
          </p>
        </DocSection>

        <DocSection number={14} title="Why Spam Patterns Change Over Time (Concept Drift)">
          <p>
            Spammers continuously adapt via leetspeak obfuscation (<code className="text-cyan-300">FR3E</code>,{' '}
            <code className="text-cyan-300">C@SH</code>), rotating shortened URLs, and seasonal
            phishing lures. Periodic retraining on newly flagged carrier messages is essential to
            counteract concept drift.
          </p>
        </DocSection>
      </div>

      <DocSection number={15} title="Conclusion & Future Scope">
        <p>
          SMS Shield demonstrates a complete, reproducible telecom spam-filtering pipeline from
          Pandas deduplication and TF-IDF vectorization to precision-calibrated classification.
          Future scope includes integrating real-world carrier feedback loops, character n-gram
          features for obfuscated text, and automated drift monitoring.
        </p>
      </DocSection>
    </div>
  );
}
