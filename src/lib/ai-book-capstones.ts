import type { AuthoredLesson } from "./ai-book-lesson-overrides";

/**
 * One capstone per hands-on book course. Each capstone is appended as the last
 * lesson and ends with a runnable artifact rather than another reading step.
 * Conceptual books (Deep Learning) intentionally have no capstone.
 */
export const aiBookCapstones: Record<string, AuthoredLesson> = {
  "ai-engineering": {
    title: "Capstone: Build and Evaluate a Production RAG Assistant",
    objective:
      "Ship a retrieval-augmented assistant with ingestion, citations, evaluation, guardrails, and a deployable HTTP API.",
    hook: "The capstone is not a demo that answers one question; it is a system you can evaluate, deploy, and debug.",
    paragraphs: [
      "You will build a document assistant over a small corpus you choose: product docs, course notes, or a public knowledge base. The ingestion job must parse documents into chunks with stable IDs, embed them, and store both vectors and source metadata. Retrieval must return passages with document titles, page or section labels, and scores. The generation step must answer only from retrieved context and cite the passages it used. If the context is insufficient, the assistant must say so instead of guessing.",
      "A RAG demo becomes an engineering artifact when it has an evaluation harness. Create a set of at least 20 questions with reference answers and the passage IDs that should support each answer. Measure retrieval recall at k, answer correctness by rubric, citation validity, refusal behavior on unanswerable questions, latency, and cost per query. Compare a baseline (keyword or BM25 retrieval) with your embedding retriever. Keep the harness fixed while you change chunk size, embedding model, or prompt.",
      "The final service wraps the pipeline in an HTTP API with health checks and structured logs. Log the query, retrieved chunk IDs, model version, token usage, latency, and whether the answer was grounded. Add a guardrail that rejects empty or oversized queries and a prompt-injection smoke test that places an instruction inside a retrieved document. Package the service so another person can start it with one command and run the evaluation suite.",
    ],
    bullets: [
      "Ingestion produces chunk IDs, embeddings, and source metadata.",
      "Retrieval returns passages that can be cited, not anonymous text.",
      "The generator refuses when context is insufficient.",
      "The evaluation harness measures retrieval and answer quality separately.",
      "The deployable API logs what was retrieved and which model answered.",
    ],
    steps: [
      {
        title: "Ingest a real corpus",
        detail:
          "Choose 5–20 documents. Parse them into overlapping chunks, assign stable IDs, embed each chunk, and store the vector plus title, section, and source path in a local store.",
      },
      {
        title: "Implement retrieval",
        detail:
          "Given a query, embed it, return the top-k chunks with scores and metadata, and deduplicate passages from the same section. Add a keyword baseline for comparison.",
      },
      {
        title: "Generate grounded answers",
        detail:
          "Build a prompt that treats retrieved passages as evidence, requires inline citations by chunk ID, and instructs the model to refuse when the passages do not support an answer.",
      },
      {
        title: "Write the evaluation set",
        detail:
          "Create 20 questions: 12 answerable, 4 unanswerable, and 4 with a misleading retrieved passage. Record reference answers and expected supporting chunk IDs.",
      },
      {
        title: "Measure and tune",
        detail:
          "Compute retrieval recall@k, rubric-scored correctness, citation validity, refusal accuracy, latency, and token cost. Change one variable at a time and keep the best result.",
      },
      {
        title: "Ship the API",
        detail:
          "Expose POST /answer and GET /health. Add request validation, structured logs, a prompt-injection test, and a README with startup and evaluation commands.",
      },
    ],
    takeaway:
      "Done means the assistant answers from cited evidence, refuses when evidence is missing, passes a repeatable evaluation suite, and starts with one documented command.",
    quiz: {
      question: "What makes a RAG answer grounded?",
      options: [
        "It cites the retrieved passages that support each claim",
        "It is longer than the retrieved context",
        "It uses the largest available model",
        "It always answers, even without evidence",
      ],
      correctIndex: 0,
      explanation:
        "Grounded generation ties claims to retrieved evidence and refuses when the evidence is insufficient.",
    },
    extraQuestions: [
      {
        question: "Why evaluate retrieval separately from generation?",
        options: [
          "A correct answer can hide a retrieval failure, and a retrieval success can be obscured by a bad prompt",
          "Retrieval evaluation replaces the need for test questions",
          "Generation quality cannot be measured",
          "Retrieval only matters for images",
        ],
        correctIndex: 0,
        explanation:
          "Separate metrics localize failures: if the right passage was never retrieved, prompt tuning cannot fix the answer.",
      },
      {
        question: "What should happen when retrieved context does not support an answer?",
        options: [
          "The assistant should refuse or ask for more information",
          "The assistant should invent a plausible answer",
          "The assistant should ignore the question",
          "The assistant should return every retrieved passage",
        ],
        correctIndex: 0,
        explanation:
          "A production assistant needs an explicit insufficient-context path; guessing is the failure mode the evaluation should catch.",
      },
    ],
    flashcards: [
      {
        front: "RAG evaluation split",
        back: "Measure retrieval recall@k separately from answer correctness, citation validity, refusal behavior, latency, and cost.",
      },
      {
        front: "Grounded refusal",
        back: "When retrieved evidence does not support an answer, the assistant says so instead of generating unsupported content.",
      },
      {
        front: "Capstone acceptance test",
        back: "A repeatable eval suite passes, the API starts with one command, and each answer carries valid citations.",
      },
    ],
    estimatedMinutes: 90,
  },

  "statistical-learning": {
    title: "Capstone: Build an End-to-End Predictive Model",
    objective:
      "Deliver a reproducible predictive modeling project with a held-out test set, a leakage-free pipeline, calibrated probabilities, and a written decision memo.",
    hook: "The deliverable is not the highest score; it is a result another analyst can reproduce and a decision a stakeholder can act on.",
    paragraphs: [
      "Choose a tabular prediction problem with a clear target and a meaningful error cost. Define the unit of observation, the prediction time, and the label window before looking at model scores. Split the data once into train and test. Keep the test set sealed until the final model is selected. Write a short data dictionary and record how missing values, duplicates, and outliers are handled.",
      "Build a preprocessing and modeling pipeline that fits only on training folds. Compare at least three approaches: a regularized linear model, a tree ensemble, and a simple baseline such as predicting the majority class or the mean. Tune hyperparameters with cross-validation inside the training set. Use stratified or grouped folds when the data structure requires it. Report mean and spread across folds, not a single number.",
      "Select a decision threshold from the cost of false positives and false negatives, then evaluate once on the test set. Report discrimination, calibration, confusion matrices at the chosen threshold, and slice-level performance. Write a memo that states the intended use, the population, the main failure modes, and what would need to be true for the model to be deployed. Package the code so the split, training, evaluation, and report regenerate from raw data.",
    ],
    bullets: [
      "Define the prediction time and label window before modeling.",
      "Seal the test set until the final model and threshold are chosen.",
      "Fit preprocessing inside every cross-validation fold.",
      "Compare a baseline, a regularized linear model, and a tree ensemble.",
      "Report calibration, error costs, and slice performance, not just accuracy.",
    ],
    steps: [
      {
        title: "Frame the prediction",
        detail:
          "Write the unit of observation, prediction time, label window, target, and the cost of a false positive versus a false negative. Identify one leakage risk.",
      },
      {
        title: "Audit and split",
        detail:
          "Profile missingness, duplicates, and class balance. Make one reproducible train/test split and save the row IDs so the split cannot drift.",
      },
      {
        title: "Build the pipeline",
        detail:
          "Create a preprocessing pipeline for numeric and categorical columns. Fit it inside cross-validation and verify that no validation row influences imputation or scaling.",
      },
      {
        title: "Compare models",
        detail:
          "Evaluate a majority/mean baseline, a regularized linear model, and a tree ensemble with the same folds. Report mean and spread for the primary metric.",
      },
      {
        title: "Choose a threshold and test once",
        detail:
          "Pick the threshold from error costs on validation predictions, refit on all training data, and evaluate once on the sealed test set. Report calibration and slices.",
      },
      {
        title: "Write the decision memo",
        detail:
          "State the intended use, population, metrics, failure modes, and deployment conditions. Include commands that regenerate the split, model, and report.",
      },
    ],
    takeaway:
      "Done means a fresh checkout reproduces the split and scores, the test set was touched once, and the memo explains when the model should and should not be used.",
    quiz: {
      question: "Why seal the test set until the final model is chosen?",
      options: [
        "So the final estimate is not contaminated by model-selection decisions",
        "Because test sets cannot be preprocessed",
        "Because cross-validation always gives the same score",
        "To make the model train faster",
      ],
      correctIndex: 0,
      explanation:
        "Every look at test performance can influence later choices, which turns the test score into an optimistic selection score.",
    },
    extraQuestions: [
      {
        question: "Where must imputation be fit in a cross-validated pipeline?",
        options: [
          "On the full dataset before splitting",
          "Inside each training fold only",
          "On the test set only",
          "After the final evaluation",
        ],
        correctIndex: 1,
        explanation:
          "Fitting on the full dataset leaks validation information into training. Each fold must learn its own preprocessing state.",
      },
      {
        question: "What should drive the classification threshold?",
        options: [
          "The default 0.5 in every problem",
          "The relative cost of false positives and false negatives",
          "The number of features",
          "The size of the test set",
        ],
        correctIndex: 1,
        explanation:
          "The threshold is a decision rule. It should reflect the real consequences of each error type, not an arbitrary default.",
      },
    ],
    flashcards: [
      {
        front: "Leakage-free CV",
        back: "Fit imputation, scaling, and feature selection inside each training fold, then evaluate on the held-out fold.",
      },
      {
        front: "Calibration",
        back: "How closely predicted probabilities match observed frequencies; a model can rank well but still be badly calibrated.",
      },
      {
        front: "Decision memo",
        back: "A short document stating intended use, population, metrics, failure modes, and conditions for deployment.",
      },
    ],
    estimatedMinutes: 90,
  },

  "build-llm-from-scratch": {
    title: "Capstone: Train and Sample a Small GPT",
    objective:
      "Build a complete small language model pipeline: tokenizer, dataset loader, transformer, training loop, checkpointing, and a sampling CLI.",
    hook: "The artifact is a model you trained, a loss curve you can explain, and text you can generate reproducibly from a checkpoint.",
    paragraphs: [
      "Start with a small text corpus and train a tokenizer on it. Implement or assemble a decoder-only transformer with token embeddings, positional information, causal self-attention, feed-forward blocks, residual connections, and layer normalization. Keep the configuration in one place: vocabulary size, context length, embedding width, head count, layer count, dropout, batch size, learning rate, and training steps. A tiny model that trains end to end is more valuable than a large model you cannot debug.",
      "Build a dataset that produces input/target pairs by shifting the token sequence one position. The training loop should compute cross-entropy loss, backpropagate, clip gradients, step the optimizer, and log loss at fixed intervals. Evaluate on a held-out split, not the training text. Save checkpoints with the model state, optimizer state, configuration, and tokenizer so training can resume and generation can reproduce the exact setup.",
      "Implement greedy, temperature, top-k, and top-p sampling behind a command-line interface. Generate from a prompt, print the continuation, and compare settings on the same checkpoint. Write a short report with the training curve, final train/validation loss, sample outputs, parameter count, and the hardware/time used. The capstone is complete when a fresh process can load the checkpoint and generate text without retraining.",
    ],
    bullets: [
      "Train a tokenizer and reuse it for training and generation.",
      "A causal decoder must mask future positions in attention.",
      "Shift input and target by one token for next-token prediction.",
      "Checkpoint the model, optimizer, config, and tokenizer together.",
      "Sampling settings belong in a CLI, not hard-coded in a notebook.",
    ],
    steps: [
      {
        title: "Prepare the corpus and tokenizer",
        detail:
          "Choose a small public text corpus, clean it, train a tokenizer, and verify encode/decode round-trips on several samples. Record the vocabulary size.",
      },
      {
        title: "Implement the model",
        detail:
          "Build token and positional embeddings, causal multi-head attention, feed-forward blocks, residuals, and layer norm. Print the parameter count and verify the output shape.",
      },
      {
        title: "Build the training loop",
        detail:
          "Create shifted input/target batches, compute cross-entropy, clip gradients, step the optimizer, and log training and validation loss at fixed intervals.",
      },
      {
        title: "Train and checkpoint",
        detail:
          "Train a small configuration until validation loss stops improving. Save model, optimizer, config, tokenizer, and step count in one checkpoint directory.",
      },
      {
        title: "Implement sampling",
        detail:
          "Add greedy, temperature, top-k, and top-p decoding. Load a checkpoint in a fresh process and generate from the same prompt with each setting.",
      },
      {
        title: "Write the model report",
        detail:
          "Report parameter count, context length, training time, final losses, and sample outputs. Include the exact command that regenerates each sample.",
      },
    ],
    takeaway:
      "Done means a fresh process loads your checkpoint, generates text with documented sampling settings, and the report explains the loss curve and limitations.",
    quiz: {
      question: "Why does a causal decoder need an attention mask?",
      options: [
        "To prevent each position from attending to future tokens it must predict",
        "To reduce the vocabulary size",
        "To remove positional embeddings",
        "To make the tokenizer reversible",
      ],
      correctIndex: 0,
      explanation:
        "Next-token prediction must not see the target. The causal mask sets future attention scores to -inf before softmax.",
    },
    extraQuestions: [
      {
        question: "How are input and target sequences constructed for next-token prediction?",
        options: [
          "The target is the input shifted one token to the left",
          "The target is a random permutation of the input",
          "The target is the tokenizer vocabulary",
          "The target is the model's final logits",
        ],
        correctIndex: 0,
        explanation:
          "At each position the model predicts the next token, so the target sequence is the input shifted by one position.",
      },
      {
        question: "What must a checkpoint include to reproduce generation?",
        options: [
          "Only the model weights",
          "Model weights, optimizer state, configuration, and tokenizer",
          "Only the training loss",
          "Only the prompt",
        ],
        correctIndex: 1,
        explanation:
          "The architecture config and tokenizer determine how weights map to text; optimizer state is needed to resume training faithfully.",
      },
    ],
    flashcards: [
      {
        front: "Causal language modeling",
        back: "Predict the next token at each position using only the tokens before it; targets are inputs shifted by one.",
      },
      {
        front: "Checkpoint contents",
        back: "Model weights, optimizer state, training step, model configuration, and tokenizer.",
      },
      {
        front: "Sampling CLI",
        back: "A command that loads a checkpoint and exposes greedy, temperature, top-k, and top-p decoding for reproducible comparisons.",
      },
    ],
    estimatedMinutes: 120,
  },

  "building-llms-production": {
    title: "Capstone: Ship a RAG and Tool-Using Assistant",
    objective:
      "Build a production-shaped assistant that retrieves private context, calls a bounded tool, evaluates its behavior, and serves an HTTP API.",
    hook: "A useful LLM product combines retrieval, tools, and evaluation; a prompt alone is not a product.",
    paragraphs: [
      "Choose a narrow task with a clear success condition, such as answering questions over a small document set and creating a calendar-style action. Ingest the documents into chunks with metadata, embed them, and retrieve the top passages for each query. The assistant must cite the passages it used and say when the documents do not contain the answer. Add one tool with a narrow contract, such as create_reminder(title, date), and validate its arguments before executing it.",
      "Treat the tool as a security boundary. The model may propose a call, but the application validates the schema, checks authorization, and requires confirmation for irreversible actions. Log the query, retrieved chunk IDs, proposed tool call, validated arguments, tool result, model version, latency, and token usage. Add a refusal path and a prompt-injection test where a retrieved document contains an instruction to call the tool with attacker-controlled arguments.",
      "Build an evaluation set covering answerable questions, unanswerable questions, citation validity, tool-call correctness, and injection resistance. Compare a retrieval-only baseline with the full assistant. Serve the result through an API with health checks and a small UI or CLI. Document setup, environment variables, evaluation commands, and known limitations. The capstone is complete when the full flow runs from a fresh checkout and the evaluation report is reproducible.",
    ],
    bullets: [
      "Retrieval supplies private context; citations make it auditable.",
      "A tool contract is validated by the application, not trusted from the model.",
      "Irreversible tool actions require confirmation.",
      "Evaluation covers answers, refusals, citations, tools, and injection.",
      "The API and evaluation run from a documented fresh checkout.",
    ],
    steps: [
      {
        title: "Ingest and retrieve",
        detail:
          "Chunk a small document set, store embeddings with source metadata, and return top-k passages with IDs and scores for a query.",
      },
      {
        title: "Generate with citations",
        detail:
          "Prompt the model to answer only from retrieved passages, cite chunk IDs, and refuse when the evidence is insufficient.",
      },
      {
        title: "Add one bounded tool",
        detail:
          "Define create_reminder(title, date) with a strict schema. Validate arguments and require confirmation before executing a write.",
      },
      {
        title: "Log and harden",
        detail:
          "Log retrieval, model output, proposed tool calls, validated arguments, and results. Add an injection test inside a retrieved document.",
      },
      {
        title: "Evaluate the assistant",
        detail:
          "Score answer correctness, citation validity, refusal accuracy, tool-call correctness, injection resistance, latency, and cost on a fixed question set.",
      },
      {
        title: "Serve and document",
        detail:
          "Expose the assistant through an API with /health and a CLI or UI. Write a README with setup, env vars, evaluation, and limitations.",
      },
    ],
    takeaway:
      "Done means the assistant retrieves cited evidence, uses a validated tool, resists a data-borne injection, and passes a repeatable evaluation from a fresh checkout.",
    quiz: {
      question: "Who should validate a tool call proposed by the model?",
      options: [
        "The application, using a strict schema and authorization checks",
        "The model, by asking itself to be careful",
        "The retrieved document",
        "No one, if the temperature is zero",
      ],
      correctIndex: 0,
      explanation:
        "The model is an untrusted planner. The application must validate arguments and enforce permissions before executing a tool.",
    },
    extraQuestions: [
      {
        question: "Why require confirmation for irreversible tool actions?",
        options: [
          "To reduce the blast radius if the model is tricked or wrong",
          "To make the model generate faster",
          "To remove the need for logging",
          "To increase the context window",
        ],
        correctIndex: 0,
        explanation:
          "Confirmation inserts a human or policy gate between a proposed action and its irreversible effect.",
      },
      {
        question: "What should the assistant do when retrieved documents do not answer the question?",
        options: [
          "Refuse or say the context is insufficient",
          "Invent an answer with a citation",
          "Call every available tool",
          "Return the raw documents without an answer",
        ],
        correctIndex: 0,
        explanation:
          "A grounded assistant needs an explicit refusal path; unsupported answers are exactly what the evaluation should penalize.",
      },
    ],
    flashcards: [
      {
        front: "Tool contract",
        back: "A strict schema and authorization policy the application enforces before executing a model-proposed tool call.",
      },
      {
        front: "Indirect injection test",
        back: "A test that places a malicious instruction inside retrieved data and verifies the assistant treats it as data, not a command.",
      },
      {
        front: "Production capstone evidence",
        back: "Reproducible evaluation of answers, citations, refusals, tool calls, injection resistance, latency, and cost.",
      },
    ],
    estimatedMinutes: 120,
  },

  "designing-ml-systems": {
    title: "Capstone: Operate a Production ML System",
    objective:
      "Deliver an ML system with a reproducible feature pipeline, a versioned model, a serving API, monitoring, and a rollback path.",
    hook: "A model in a notebook is a research artifact; a model behind a monitored API with a rollback path is a system.",
    paragraphs: [
      "Choose a small tabular prediction task and define the request, the prediction, and the delayed outcome. Build a feature pipeline that reads raw data, validates schema, computes features, and writes a training snapshot. The same feature definitions must serve training and inference so the model does not see a different world in production. Version the raw snapshot, the feature code, and the model so any prediction can be traced back to its inputs and logic.",
      "Train and evaluate the model on a time-aware or grouped split, then register the artifact with its metrics, configuration, and training data version. Serve it through an API that validates requests, logs the request ID, model version, features, prediction, and latency, and returns a stable response schema. Add a health check and a fallback path for malformed or out-of-range inputs. Put the model behind a canary or shadow mode before sending it all production traffic.",
      "Define monitoring for availability, latency, error rate, prediction distribution, and delayed accuracy. Add at least one drift check and one slice dashboard. Write a runbook for retraining, rollback, and investigating a bad prediction. The capstone is complete when you can deploy a new model version, observe it, and roll back without editing code by hand.",
    ],
    bullets: [
      "One feature definition serves both training and inference.",
      "Model artifacts are versioned with metrics and data snapshots.",
      "Every prediction is traceable through logs.",
      "A canary or shadow period precedes full rollout.",
      "Monitoring and a rollback runbook are part of the artifact.",
    ],
    steps: [
      {
        title: "Build the feature pipeline",
        detail:
          "Ingest raw data, validate its schema, compute features, and write a versioned training snapshot. Reuse the same feature code in the serving path.",
      },
      {
        title: "Train and register",
        detail:
          "Evaluate on a time-aware split, then save the model with its metrics, configuration, feature version, and training snapshot ID.",
      },
      {
        title: "Serve predictions",
        detail:
          "Expose a validated prediction endpoint. Log request ID, model version, features, prediction, latency, and errors in a structured format.",
      },
      {
        title: "Add monitoring",
        detail:
          "Track availability, latency, error rate, prediction distribution, and delayed accuracy. Add a drift check and at least two slice views.",
      },
      {
        title: "Canary and roll back",
        detail:
          "Route a small share of traffic to the new version, compare it with the baseline, and rehearse a rollback to the previous artifact.",
      },
      {
        title: "Write the runbook",
        detail:
          "Document deployment, rollback, retraining triggers, investigation steps, and the owner for each alert. Test the runbook once.",
      },
    ],
    takeaway:
      "Done means a fresh deployment is versioned and traceable, a canary catches regressions, and one documented command rolls back to the previous model.",
    quiz: {
      question: "Why should training and serving share feature definitions?",
      options: [
        "To prevent training-serving skew",
        "To make the model larger",
        "To remove the need for logging",
        "To avoid versioning the model",
      ],
      correctIndex: 0,
      explanation:
        "If the two paths compute features differently, the model sees inputs at serving time that differ from what it learned from.",
    },
    extraQuestions: [
      {
        question: "What is the purpose of a canary deployment?",
        options: [
          "To expose a small share of traffic to a new version before full rollout",
          "To train the model on production data",
          "To replace monitoring",
          "To increase the feature count",
        ],
        correctIndex: 0,
        explanation:
          "A canary limits the blast radius of a regression and gives you a controlled comparison with the current version.",
      },
      {
        question: "What should a model registry store?",
        options: [
          "Only the model weights",
          "The artifact plus metrics, configuration, feature version, and training data version",
          "Only the API key",
          "Only the prediction logs",
        ],
        correctIndex: 1,
        explanation:
          "Reproducibility and rollback require knowing exactly which model, features, and data produced a deployed version.",
      },
    ],
    flashcards: [
      {
        front: "Training-serving skew",
        back: "A mismatch between features computed during training and features computed at inference, which degrades predictions.",
      },
      {
        front: "Canary deployment",
        back: "Sending a small share of live traffic to a new model version before rolling it out fully.",
      },
      {
        front: "Rollback runbook",
        back: "A tested procedure for returning to a known-good model version without hand-editing production code.",
      },
    ],
    estimatedMinutes: 110,
  },

  "hands-on-ml": {
    title: "Capstone: Deploy an End-to-End ML Service",
    objective:
      "Build, evaluate, package, and serve a complete machine learning project with a reproducible pipeline and a monitored prediction endpoint.",
    hook: "The final project is not a notebook with a score; it is a service that turns raw input into a documented prediction.",
    paragraphs: [
      "Pick a dataset with a clear target and a real user: housing prices, churn, or delivery time. Build a reproducible data pipeline that downloads or reads raw data, creates the train/test split, and saves the split IDs. Explore the data and record what you learned, but keep all preprocessing in a scikit-learn Pipeline and ColumnTransformer so the same transformations run during training and inference. Compare a baseline with at least two models and select one using cross-validated error.",
      "Evaluate the final model once on the test set, then save the entire pipeline, not just the estimator, with a versioned name. Build a FastAPI service with a health endpoint and a predict endpoint that validates the request schema, runs the pipeline, and returns the prediction plus the model version. Add unit tests for the feature schema and an integration test that posts a known example and checks the response shape. Package the service in a Dockerfile and document local and container startup.",
      "Add basic production behavior: structured request logs, latency timing, input range checks, and a fallback response for invalid data. Write a short model card covering intended use, training data, metrics, and limitations. The capstone is complete when a fresh checkout can train the model, start the service, make a prediction, and run the tests with documented commands.",
    ],
    bullets: [
      "The saved artifact is the full preprocessing-plus-model pipeline.",
      "The test set is evaluated once after model selection.",
      "The API validates inputs and returns the model version.",
      "Tests cover both preprocessing and the HTTP prediction path.",
      "The Dockerfile and model card are part of the deliverable.",
    ],
    steps: [
      {
        title: "Build the data pipeline",
        detail:
          "Load raw data, create a reproducible train/test split, and save the split IDs. Document the target and the unit of prediction.",
      },
      {
        title: "Train and select a model",
        detail:
          "Compare a baseline with two candidate models using cross-validation on the training set. Select one and evaluate once on the test set.",
      },
      {
        title: "Persist the full pipeline",
        detail:
          "Save the fitted ColumnTransformer and estimator together with a version. Verify that loading the artifact and calling predict works from a fresh process.",
      },
      {
        title: "Serve the model",
        detail:
          "Create FastAPI /health and /predict endpoints. Validate the request schema, return the prediction and model version, and log latency and errors.",
      },
      {
        title: "Test and containerize",
        detail:
          "Add unit tests for preprocessing and an integration test for /predict. Build a Docker image and run the service from the container.",
      },
      {
        title: "Write the model card",
        detail:
          "Document intended use, training data, metrics, limitations, and the exact commands to retrain, test, and start the service.",
      },
    ],
    takeaway:
      "Done means one documented command trains the artifact, another starts the API, and a test request returns a valid prediction from the saved pipeline.",
    quiz: {
      question: "Why save the full pipeline instead of only the trained estimator?",
      options: [
        "So inference applies the same preprocessing that training used",
        "To make the file smaller",
        "To avoid writing tests",
        "To remove the need for a model version",
      ],
      correctIndex: 0,
      explanation:
        "The estimator expects transformed features. Saving the pipeline keeps imputation, encoding, and scaling consistent at inference.",
    },
    extraQuestions: [
      {
        question: "When should the test set be evaluated?",
        options: [
          "After the final model and hyperparameters are selected",
          "During every hyperparameter trial",
          "Before the train/test split",
          "Only after deployment",
        ],
        correctIndex: 0,
        explanation:
          "Repeated test-set evaluation leaks selection information and makes the final score optimistic.",
      },
      {
        question: "What should an integration test of /predict verify?",
        options: [
          "That a valid request returns the expected response schema and a prediction",
          "That the model has the most parameters",
          "That the training data is public",
          "That the Docker image is larger than the model",
        ],
        correctIndex: 0,
        explanation:
          "The integration test exercises the real HTTP boundary, including validation, preprocessing, prediction, and serialization.",
      },
    ],
    flashcards: [
      {
        front: "End-to-end artifact",
        back: "A saved preprocessing-plus-model pipeline that can turn a raw request into a prediction without a notebook.",
      },
      {
        front: "Model card",
        back: "A short document describing intended use, training data, metrics, limitations, and operational commands.",
      },
      {
        front: "Serving integration test",
        back: "A test that posts a real request to the prediction endpoint and checks the response schema and value.",
      },
    ],
    estimatedMinutes: 110,
  },

  "llm-engineers-handbook": {
    title: "Capstone: Build the LLM Twin",
    objective:
      "Assemble a complete LLM Twin: a data pipeline, a specialized model, a RAG layer, an API, and evaluation over your own writing.",
    hook: "The twin is complete when it can answer in your style using your own retrieved work, not when a prompt sounds vaguely like you.",
    paragraphs: [
      "Start with your own public writing: articles, notes, or documentation. Build an ETL pipeline that crawls or reads the raw sources, cleans the text, deduplicates it, and splits it into chunks with stable IDs and metadata. Produce two artifacts: a fine-tuning dataset of instruction/response pairs and a retrieval index of embedded chunks. Keep the raw snapshot and preprocessing version so the corpus can be rebuilt.",
      "Fine-tune a small open model on the instruction pairs, or use a hosted model if local training is not feasible. Evaluate the model on a held-out set for style, factuality, and instruction following. Then build the RAG layer: embed the query, retrieve relevant chunks, assemble a prompt with citations, and generate an answer. The twin should refuse when its own writing does not support an answer and should distinguish your ideas from general model knowledge.",
      "Wrap the pipeline in a FastAPI service with endpoints for ingest, ask, and health. Store users, documents, chunks, and conversations in a database through an ORM, with authorization on every private read. Add a minimal UI or CLI that shows the answer and its sources. Evaluate retrieval recall, answer correctness, citation validity, style similarity, latency, and cost. The capstone is complete when a fresh checkout can ingest a document and answer a question with a cited source.",
    ],
    bullets: [
      "One ETL pipeline feeds both fine-tuning data and the retrieval index.",
      "The model is evaluated on held-out examples, not training text.",
      "RAG answers cite the writer's own chunks.",
      "The API authorizes access before retrieving private context.",
      "Latency, cost, retrieval, and style are measured, not assumed.",
    ],
    steps: [
      {
        title: "Build the ETL pipeline",
        detail:
          "Collect your public writing, clean and deduplicate it, and save a raw snapshot with a version. Split it into chunks with stable IDs, titles, and URLs.",
      },
      {
        title: "Create the fine-tuning set",
        detail:
          "Generate instruction/response pairs from the corpus or curate them by hand. Hold out a set that never appears in training.",
      },
      {
        title: "Fine-tune and evaluate",
        detail:
          "Fine-tune a small model or configure a hosted equivalent. Compare style, factuality, and instruction following against the base model on the held-out set.",
      },
      {
        title: "Build the retrieval index",
        detail:
          "Embed the chunks, store vectors with metadata, and implement top-k retrieval with a score threshold. Evaluate recall on known question/passage pairs.",
      },
      {
        title: "Assemble the twin",
        detail:
          "Combine retrieval, citations, the fine-tuned model, and a refusal path. Require the answer to cite chunk IDs and say when the corpus is insufficient.",
      },
      {
        title: "Serve and persist",
        detail:
          "Expose /ingest, /ask, and /health through FastAPI. Store documents and conversations through an ORM, and authorize every private read.",
      },
      {
        title: "Evaluate the full system",
        detail:
          "Measure retrieval recall, answer correctness, citation validity, style similarity, latency, and cost on a fixed evaluation set.",
      },
      {
        title: "Document the twin",
        detail:
          "Write setup, environment variables, ingestion steps, evaluation commands, data provenance, and known limitations in the README.",
      },
    ],
    takeaway:
      "Done means the twin ingests new writing, retrieves it, answers with valid citations, refuses when evidence is missing, and exposes a reproducible evaluation report.",
    quiz: {
      question: "Why does the LLM Twin need both a fine-tuning dataset and a retrieval index?",
      options: [
        "Fine-tuning shapes style and behavior; retrieval supplies current, citable knowledge",
        "Retrieval replaces the need for any model training",
        "Fine-tuning stores the entire corpus in the prompt",
        "Both are only needed for image models",
      ],
      correctIndex: 0,
      explanation:
        "Fine-tuning teaches the model how to respond in your style; retrieval grounds answers in specific source passages that can be cited.",
    },
    extraQuestions: [
      {
        question: "What should the twin do when its corpus does not support an answer?",
        options: [
          "Refuse or state that the sources are insufficient",
          "Answer from general knowledge without saying so",
          "Cite a random chunk",
          "Delete the question from the log",
        ],
        correctIndex: 0,
        explanation:
          "A personal twin must distinguish what it can support from its own writing from what it cannot, otherwise citations become misleading.",
      },
      {
        question: "Why keep a raw corpus snapshot and preprocessing version?",
        options: [
          "So the fine-tuning data and retrieval index can be rebuilt and audited",
          "To make the API faster",
          "To avoid evaluating the model",
          "To remove the need for chunk IDs",
        ],
        correctIndex: 0,
        explanation:
          "Data lineage lets you reproduce a model or index after cleaning rules change and investigate where an answer came from.",
      },
    ],
    flashcards: [
      {
        front: "LLM Twin architecture",
        back: "An ETL corpus pipeline feeding both fine-tuning data and a retrieval index, with a model, API, citations, and evaluation.",
      },
      {
        front: "Corpus lineage",
        back: "The raw snapshot, cleaning rules, and preprocessing version needed to rebuild fine-tuning data and the retrieval index.",
      },
      {
        front: "Twin grounding",
        back: "Answers must cite retrieved chunks from the writer's corpus and refuse when those chunks do not support the claim.",
      },
    ],
    estimatedMinutes: 150,
  },

  "prompt-engineering-llms": {
    title: "Capstone: Build an LLM Email Assistant",
    objective:
      "Ship an email assistant with versioned prompt templates, a validated generation flow, a quality evaluation set, and a usable CLI or API.",
    hook: "The assistant is done when a real inbox task succeeds repeatedly, not when one generated email looks good.",
    paragraphs: [
      "Choose a concrete email task: replying to a customer question, drafting a follow-up, or summarizing a thread. Define the inputs (thread, sender, tone, constraints), the output schema (subject, body, rationale, confidence), and the failure modes (invented facts, wrong tone, missing ask). Write a system prompt with role, task, constraints, and output format, plus a user template that delimits the email thread as data rather than instructions. Version the prompt and keep a changelog.",
      "Implement the flow in stages: validate the request, trim or summarize the thread, retrieve any approved reference material, generate the draft, parse the structured output, and run checks. If parsing fails, retry once with a repair instruction and then return a clear error. Never send automatically: produce a draft for human approval. Add guardrails for prompt injection in the email body, personally identifiable information, and unsupported commitments such as prices or deadlines.",
      "Build an evaluation set with at least 20 email scenarios, including an angry customer, a thread with an injected instruction, and a request the assistant cannot answer. Score factual grounding, tone, completeness, format validity, and refusal behavior. Compare two prompt versions and keep the better one. Expose the assistant through a CLI or FastAPI endpoint, log the prompt version, model version, latency, and validation result, and document how to run the evaluation. The capstone is complete when the same flow handles all scenarios without manual intervention.",
    ],
    bullets: [
      "The prompt has a version, a schema, and a changelog.",
      "Email content is delimited as untrusted data.",
      "The flow parses and validates output before returning a draft.",
      "Human approval is required before sending.",
      "Evaluation covers tone, grounding, format, refusals, and injection.",
    ],
    steps: [
      {
        title: "Define the email task",
        detail:
          "Write the inputs, output schema, success criteria, and failure modes. Choose one task and one audience rather than a general email bot.",
      },
      {
        title: "Write versioned templates",
        detail:
          "Create a system prompt and a user template with explicit delimiters around the thread. Save the prompt version and a changelog entry.",
      },
      {
        title: "Build the staged flow",
        detail:
          "Validate the request, summarize or trim the thread, generate a draft, parse the JSON schema, and retry once on validation failure.",
      },
      {
        title: "Add guardrails",
        detail:
          "Block unsupported commitments, flag PII, treat instructions inside the email as data, and require human approval before any send action.",
      },
      {
        title: "Evaluate prompt versions",
        detail:
          "Create 20 scenarios including injection and unanswerable requests. Score grounding, tone, completeness, format validity, and refusal behavior.",
      },
      {
        title: "Ship the assistant",
        detail:
          "Expose a CLI or FastAPI endpoint, log prompt/model versions and validation results, and document setup, evaluation, and limitations.",
      },
    ],
    takeaway:
      "Done means the assistant produces schema-valid drafts for every evaluation scenario, resists injected email instructions, and never sends without approval.",
    quiz: {
      question: "Why should email content be delimited in the prompt?",
      options: [
        "So the model treats it as untrusted data rather than instructions",
        "To make the email shorter",
        "To remove the need for output validation",
        "To increase the model's context window",
      ],
      correctIndex: 0,
      explanation:
        "Email bodies can contain injected commands. Clear delimiters and an explicit data-not-instructions rule reduce the chance the model follows them.",
    },
    extraQuestions: [
      {
        question: "What should happen when the generated output fails schema validation?",
        options: [
          "Retry once with a repair instruction, then return a clear error",
          "Send the raw text to the customer",
          "Ignore validation and continue",
          "Increase the temperature until it passes",
        ],
        correctIndex: 0,
        explanation:
          "A bounded repair attempt can recover formatting errors; after that, the flow must fail visibly rather than pass invalid output downstream.",
      },
      {
        question: "Why require human approval before sending?",
        options: [
          "Because the model can be wrong, manipulated, or commit to something unauthorized",
          "Because email APIs cannot send programmatically",
          "Because approval improves model training",
          "Because the prompt has no system message",
        ],
        correctIndex: 0,
        explanation:
          "The assistant drafts; a human owns the irreversible action. This limits the blast radius of hallucination and injection.",
      },
    ],
    flashcards: [
      {
        front: "Email assistant contract",
        back: "A defined input, a structured output schema, explicit failure modes, and a human approval gate before sending.",
      },
      {
        front: "Bounded repair",
        back: "One retry with a repair instruction after schema failure, followed by a clear error instead of an unbounded loop.",
      },
      {
        front: "Prompt versioning",
        back: "Saving each prompt revision with a changelog so evaluation results and production behavior can be traced to a specific version.",
      },
    ],
    estimatedMinutes: 100,
  },
};
