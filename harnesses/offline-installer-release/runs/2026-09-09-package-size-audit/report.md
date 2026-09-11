# TF agent 오프라인 설치본 용량·기능 분석

2026-09-09 조사. 실제 runtime pack manifest 26,544개 파일, 설치 패키지 METADATA/RECORD, 애플리케이션 호출 코드로 확인했다. 배포 파일이나 런타임을 수정하지 않았다.

## 측정 기준

- 배포 ZIP: 5,597,488,577바이트(5.597GB).
- 런타임 파일 합계: 9,607,729,534바이트(9.608GB / 약 8.95GiB). 패널 등 설치본 전체 실설치 측정값은 아니다.
- 모든 MB/GB는 10진수. 아래 패키지·모델 표는 압축 전 파일 크기이며 디스크 할당 클러스터 크기가 아니다.
- Inno solid compression은 여러 파일을 함께 압축한다. 따라서 패키지별 ZIP 기여량은 현재 ZIP에서 정확하게 분리할 수 없다. 압축 전 절감량과 ZIP 절감량은 다르다.
- RECORD에 존재하는 파일을 연결하고, 생성된 캐시는 원본 모듈 또는 소유 디렉터리에 배정했다. 공유 네임스페이스는 별도 그룹으로 남겼다. 바이트를 중복 계산하지 않은 Python site-packages 합계는 정확히 4,983,374,384바이트다.
- physical-packages.csv가 권장 용량표다. packages.csv는 RECORD 원시 귀속값이라 CPU/GPU ONNX 중복 기록 때문에 단순 합산하면 안 된다.

## 전체 구성

| 구성 | 압축 전 MB | 실제 기능 |
| --- | ---: | --- |
| Python 외부 패키지 전체 | 4,983.374 | 자막·누끼·로컬 TTS·클라우드 TTS 실행 엔진과 공용 라이브러리 |
| Whisper ASR 모델 | 1,621.666 | 오디오를 텍스트로 인식하는 large-v3-turbo |
| 한국어 정렬 모델 | 1,266.769 | 인식된 한국어의 단어별 시작·종료 타이밍 정렬 |
| Supertonic 모델·음성 스타일 | 403.521 | 텍스트에서 로컬 음성 생성 |
| SAM encoder/decoder | 375.718 | 정밀 모드에서 브러시로 지정한 대상 선택 |
| BiRefNet General Lite | 224.005 | 정밀 자동 누끼·마스크 정제 |
| U2Net | 175.998 | 빠른 누끼. 브러시 빠른 모드도 컴포넌트 선택 경로 사용 |
| Codex 실행 파일 | 297.362 | Codex CLI를 사용하는 AI 작업. 로컬 LLM 가중치가 아님 |
| FFmpeg·ffprobe | 198.407 | 오디오·영상 변환/추출/분석 및 메타데이터 조회 |
| Python 인터프리터·표준 라이브러리 | 58.590 | 공용 Python worker 실행 |
| 기타 | 2.319 | 샘플/고지 등 |

PyTorch 관련 실제 귀속량 3,757.318MB와 자막 두 모델 2,888.435MB만 합쳐 6,645.753MB, 런타임의 약 69.17%다.

## 주요 패키지와 앱 기능

| 패키지 | MB | 앱에서의 역할 |
| --- | ---: | --- |
| torch | 3,757.318 | WhisperX GPU/VAD/정렬. 현재 Supertonic 설정의 CUDA 검사·DLL 공급 역할도 포함 |
| onnxruntime-gpu | 379.661 | Supertonic 및 누끼 ONNX 모델의 GPU/CPU 실행 |
| llvmlite | 121.716 | Numba JIT 컴파일 기반. PyMatting을 통한 누끼 가장자리 처리 의존성 |
| scipy | 106.018 | 누끼 매팅·영상처리와 음성/수치 연산의 공용 과학 계산 |
| av | 69.139 | PyAV와 코덱 DLL. Faster Whisper 등 오디오/미디어 디코딩 |
| ctranslate2 | 62.691 | Faster Whisper 모델 추론 엔진 |
| transformers | 57.843 | 한국어 wav2vec2 등 모델 로딩·실행 |
| numpy | 38.204 | 이미지/오디오/텐서 배열의 공용 수치 연산 |
| sympy | 31.264 | PyTorch 의존성인 기호 계산 |
| pandas | 30.671 | WhisperX 계열 데이터/구간 처리 |
| scikit-learn | 26.781 | pyannote 등 의존 그래프의 분석·클러스터링·평가 도구 |
| matplotlib | 26.604 | pyannote가 요구하는 시각화 의존성. 패널 차트 때문은 아님 |
| torchaudio | 22.326 | PyTorch 음성 처리 및 torio 포함 |
| scikit-image | 21.941 | rembg 이미지/마스크 처리 의존성 |
| torchvision | 19.357 | WhisperX가 명시적으로 요구하는 PyTorch 비전 패키지. 앱 직접 호출 여부와 별개 |
| whisperx | 17.994 | 음성 인식·음성 구간 검출·단어 타이밍 정렬을 묶는 API |
| pillow | 14.757 | 이미지 로딩·크기 변경·마스크·RGBA 저장 |
| numba | 13.335 | PyMatting 수치 처리를 실행 중 컴파일해 가속 |
| grpcio | 12.438 | pyannote OpenTelemetry 등의 전이 통신 의존성 |
| fonttools | 11.181 | matplotlib 계열 글꼴 처리 의존성 |
| nltk | 9.766 | WhisperX 자연어/문장 처리 |
| networkx | 8.908 | PyTorch 등에 포함되는 그래프 알고리즘 의존성 |
| SQLAlchemy | 8.827 | pyannote-pipeline/optuna 등 전이 의존 그래프의 저장 계층 |
| tokenizers | 7.716 | Transformers용 텍스트 토큰화 |
| torchmetrics | 7.118 | pyannote/lightning 계열 지표 계산 의존성 |
| PyMatting | 3.221 | 누끼 반투명 가장자리·배경색 번짐 제거 |
| supertonic | 0.241 | ONNX 기반 로컬 TTS 호출 코드. 모델 403.521MB는 별도 |
| rembg | 0.303 | 누끼 모델 호출/후처리 코드. 모델 775.721MB는 별도 |
| httpx2 | 0.769 | Typecast/ElevenLabs 등의 HTTPS API 호출 |
| pydantic + pydantic_core | 8.726 | 클라우드 TTS 요청·응답 데이터 검증 등 |

일반 기능 설명과 설치 메타데이터상 의존성을 함께 표기한 것이다. 설치되어 있다는 사실만으로 모든 기능 분기가 실행된다고 단정하지 않는다.

## PyTorch 안의 대형 DLL

다음은 torch 용량 안에 포함되는 하위 항목이므로 다시 합산하면 안 된다.

| DLL | MB | 역할 |
| --- | ---: | --- |
| torch_cuda.dll | 762.439 | PyTorch CUDA 연산 |
| cublasLt64_12.dll | 531.812 | GPU 행렬 연산 |
| cudnn_engines_precompiled64_9.dll | 513.927 | 사전 컴파일된 cuDNN 신경망 연산 엔진 |
| cusparse64_12.dll | 287.642 | GPU 희소행렬 연산 |
| cudnn_adv64_9.dll | 282.446 | cuDNN 고급 신경망 연산 |
| cufft64_11.dll | 277.351 | GPU FFT/주파수 변환 |
| torch_cpu.dll | 256.088 | PyTorch CPU 연산. GPU 빌드에도 포함 |
| cusolver64_11.dll | 138.291 | GPU 선형대수 solver |
| cudnn_ops64_9.dll | 126.509 | cuDNN 연산 라이브러리 |
| cublas64_12.dll | 104.884 | GPU BLAS 행렬 연산 |

이 파일이 크다고 개별 삭제 가능한 것은 아니다. DLL 로딩/연산 의존성을 확인해야 한다. ONNX도 호환되는 CUDA/cuDNN DLL을 이용한다.

## 모델 세부 기능

- Whisper ASR와 한국어 alignment는 서로 다른 모델이다. 동일 모델 중복 2벌이 아니다.
- Supertonic: vector_estimator 256.535MB(음성 표현 추정), vocoder 101.424MB(파형 생성), text_encoder 36.416MB(텍스트 표현), duration_predictor 약 3.700MB(길이 예측), 음성 스타일·설정 등이 나머지다. 실제 세부 바이트는 inventory.json의 manifest-derived 파일 목록을 따른다.
- SAM은 정밀 브러시 경로에서만 선택된다. 제거 시 모든 브러시 기능이 사라진다는 설명은 부정확하다. 빠른 브러시 경로는 U2Net 컴포넌트 선택으로 구현되어 있다.

## 발견한 정리 후보와 제약

1. 번들 manifest 안에 .pyc 5,853개, 131,921,120바이트가 실제 포함되어 있다. 과거 정리 방침과 최종 팩 상태에 차이가 있다. 재생성 가능한 캐시이므로 다음 팩 재빌드에서 우선 제거 후보지만, 설치 후 재생성될 수 있고 ZIP 감소량은 별도다.
2. .pyi 5.678MB, .lib 1.060MB, .h 0.865MB도 발견했다. 타입 스텁/개발 파일 후보지만 각 패키지 런타임 사용 여부 확인이 필요하다.
3. 같은 SHA-256을 가진 파일들의 중복분 총합은 10,716,220바이트뿐이다(캐시/개발 파일과 중첩될 수 있음). 중복 제거만으로 수 GB를 줄일 수 없다. DLL이 서로 다른 경로에서 필요할 수 있으므로 중복 파일을 무작정 삭제하지 않는다.
4. onnxruntime 1.29.0과 onnxruntime-gpu 1.26.0의 RECORD가 317개 경로를 함께 주장한다. __init__.py 및 pybind .pyd의 실제 해시는 GPU RECORD와 일치하고 CPU RECORD와 불일치했다. 실행 코드 2벌이 아니며 CPU 메타데이터 자체의 별도 귀속량은 약 0.094MB다. 단순 pip uninstall로 공유 파일을 삭제하면 GPU판까지 손상될 수 있다.
5. pyannote는 현재 whisperx.asr.load_model 기본 VAD이기도 하다. 앱에 화자 분리 호출이 없다는 이유로 제거 불가. 전이 의존성을 줄이려면 VAD/로딩 경로 변경과 실제 자막 검증이 먼저다.
6. Supertonic upstream 메타데이터 자체는 torch를 요구하지 않지만 현재 앱 설치/준비 검사는 torch와 CUDA를 명시적으로 요구한다. 현재의 GPU DLL 공유 구조를 바꾸기 전에는 TTS를 유지한 채 torch 3.75GB를 단순 제거할 수 없다.
7. Cloud TTS 모델은 로컬에 없다. 그러나 현재 앱의 Cloud TTS worker는 Python이므로 Python 없이 동작한다는 주장은 부정확하다.

## 기능 변경이 있을 때의 분리 가능 범위

| 변경 | 압축 전 분리 가능한 자산 | 영향 |
| --- | ---: | --- |
| 정밀 SAM 선택형 설치 | 375.718MB | 정밀 브러시 모델이 필요할 때 설치. 빠른 경로는 별도 |
| BiRefNet 선택형 설치 | 224.005MB | 정밀 누끼 자산 필요 시 설치 |
| 로컬 TTS 모델 선택형 설치 | 403.521MB | 미설치 상태에서 로컬 TTS 불가 |
| 자막 모델 선택형 설치 | 2,888.435MB | 미설치 상태에서 현재 오프라인 전사/정렬 불가 |
| CPU/GPU 배포 분리 | 절감량 미측정 | GPU DLL 공유 구조, TTS의 CUDA 강제 조건 등 설계·QA 필요 |

공용 Python/CUDA/ONNX를 각 엔진 팩에 중복 넣으면 총설치 용량은 오히려 증가할 수 있다. 선택형 설계에서도 공용 런타임 한 벌을 유지해야 한다. 이 조사에서 어떤 기능이나 파일도 제거하지 않았다.

## 근거

- client/whisperx-worker.py:84, :97, :141 — 현재 cuda/float16 모델 로딩과 alignment.
- client/cutout_engine.py:237 — SAM/BiRefNet/U2Net 경로 선택.
- client/cutout-worker.py:469 — decontaminate 필수 조건.
- bundled rembg/bg.py:24, :115 — PyMatting 의존 및 가장자리 배경색 제거.
- install-supertone3-tts.ps1:137 — torch 검사 및 ONNX CUDA 네 세션 검사.
- client/tts-provider-worker/requirements.txt — Cloud TTS 직접 의존성.
- build-offline-runtime-pack.ps1:139 — 공용 런타임 구축 및 GPU ONNX 재설치.
- https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html — CUDA/cuDNN와 PyTorch DLL 공유.
- https://docs.nvidia.com/cuda-libraries/index.html — NVIDIA 수학 라이브러리 역할.

## 전체 설치 패키지 인벤토리

다음 표는 물리 바이트를 한 번씩만 계산한 결과다. 기능 설명은 설치된 METADATA Summary 원문이며, 주요 앱 기능 연결은 위에서 별도로 검증했다. 디렉터리/RECORD가 겹치는 네임스페이스는 별도 행으로 남긴다.

| 패키지 | 버전 | MB | 패키지 역할(METADATA) |
| --- | --- | ---: | --- |
| torch | 2.8.0+cu126 | 3757.318 | Tensors and Dynamic neural networks in Python with strong GPU acceleration |
| onnxruntime-gpu | 1.26.0 | 379.661 | ONNX Runtime is a runtime accelerator for Machine Learning models |
| llvmlite | 0.49.0 | 121.716 | lightweight wrapper around basic LLVM functionality |
| scipy | 1.17.1 | 106.018 | Fundamental algorithms for scientific computing in Python |
| av | 18.0.0 | 69.139 | Pythonic bindings for FFmpeg's libraries. |
| ctranslate2 | 4.8.1 | 62.691 | Fast inference engine for Transformer models |
| transformers | 4.57.6 | 57.843 | State-of-the-art Machine Learning for JAX, PyTorch and TensorFlow |
| numpy | 2.4.6 | 38.204 | Fundamental package for array computing in Python |
| sympy | 1.14.0 | 31.264 | Computer algebra system (CAS) in Python |
| pandas | 3.0.5 | 30.671 | Powerful data structures for data analysis, time series, and statistics |
| scikit-learn | 1.9.0 | 26.781 | A set of python modules for machine learning and data mining |
| matplotlib | 3.11.1 | 26.604 | Python plotting package |
| torchaudio | 2.8.0+cu126 | 22.326 | An audio package for PyTorch |
| scikit-image | 0.26.0 | 21.941 | Image processing in Python |
| torchvision | 0.23.0+cu126 | 19.357 | image and video datasets and models for torch deep learning |
| whisperx | 3.8.6 | 17.994 | Time-Accurate Automatic Speech Recognition using Whisper. |
| pillow | 12.3.0 | 14.757 | Python Imaging Library (fork) |
| numba | 0.67.0 | 13.335 | compiling Python code using LLVM |
| grpcio | 1.83.0 | 12.438 | HTTP/2-based RPC framework |
| fonttools | 4.63.0 | 11.181 | Tools to manipulate font files |
| nltk | 3.10.2 | 9.766 | Natural Language Toolkit |
| networkx | 3.6.1 | 8.908 | Python package for creating and manipulating graphs and networks |
| SQLAlchemy | 2.0.51 | 8.827 | Database Abstraction Library |
| tokenizers | 0.22.2 | 7.716 |  |
| torchmetrics | 1.9.0 | 7.118 | PyTorch native Metrics |
| pydantic_core | 2.46.4 | 5.754 | Core functionality for Pydantic validation and serialization |
| lightning | 2.6.5 | 5.726 | The Deep Learning framework to train, deploy, and ship AI products Lightning fast. |
| pip | 26.2.1 | 5.665 | The PyPA recommended tool for installing Python packages. |
| Pygments | 2.21.0 | 4.846 | Pygments is a syntax highlighting package written in Python. |
| torchcodec | 0.7.0 | 4.703 | A video decoder for PyTorch |
| mpmath | 1.3.0 | 3.544 | Python library for arbitrary-precision floating-point arithmetic |
| huggingface_hub | 0.36.2 | 3.492 | Client library to download and publish models, datasets and other repos on the huggingface.co hub |
| narwhals | 2.24.0 | 3.375 | Extremely lightweight compatibility layer between dataframe libraries |
| PyMatting | 1.1.15 | 3.221 | Python package for alpha matting. |
| pydantic | 2.13.4 | 2.972 | Data validation using Python type hints |
| pytorch-lightning | 2.6.5 | 2.929 | PyTorch Lightning is the lightweight PyTorch wrapper for ML researchers. Scale your models. Write less boilerplate. |
| setuptools | 84.0.0 | 2.786 | Most extensible Python build backend with support for C/C++ extension modules |
| soundfile | 0.14.0 | 2.576 | An audio library based on libsndfile, CFFI and NumPy |
| optuna | 4.9.0 | 2.557 | A hyperparameter optimization framework |
| rich | 15.0.0 | 2.413 | Render rich text, tables, progress bars, syntax highlighting, markdown and more to the terminal |
| protobuf | 6.33.6 | 2.191 |  |
| pyannote-audio | 4.0.7 | 2.173 | State-of-the-art speaker diarization toolkit |
| aiohttp | 3.14.3 | 1.535 | Async http client/server framework (asyncio) |
| faster-whisper | 1.2.1 | 1.515 | Faster Whisper transcription with CTranslate2 |
| zstandard | 0.25.0 | 1.384 | Zstandard bindings for Python |
| regex | 2026.7.19 | 1.228 | Alternative regular expression module, to replace re. |
| joblib | 1.5.3 | 1.186 | Lightweight pipelining with Python functions |
| ImageIO | 2.37.4 | 1.166 | Read and write images and video across all major formats. Supports scientific and volumetric data. |
| tifffile | 2026.3.3 | 1.090 | Read and write TIFF files |
| alembic | 1.19.1 | 1.082 | A database migration tool for SQLAlchemy. |
| typer | 0.27.1 | 1.013 | Typer, build great CLIs. Easy to code. Based on Python type hints. |
| pyparsing | 3.3.2 | 1.002 | pyparsing - Classes and methods to define and execute parsing grammars |
| fsspec | 2026.4.0 | 0.975 | File-system specification |
| anyio | 4.14.2 | 0.910 | High-level concurrency and networking framework on top of asyncio or Trio |
| antlr4-python3-runtime | 4.9.3 | 0.887 | ANTLR 4.9.3 runtime for Python 3.7 |
| safetensors | 0.8.0 | 0.885 |  |
| brotli | 1.2.0 | 0.869 | Python bindings for the Brotli compression library |
| omegaconf | 2.3.1 | 0.818 | A flexible configuration library |
| opentelemetry-semantic-conventions | 0.65b0 | 0.777 | OpenTelemetry Semantic Conventions |
| googleapis-common-protos | 1.75.1 | 0.770 | Common protobufs used in Google APIs |
| httpx2 | 2.9.1 | 0.769 | The next generation HTTP client. |
| PyYAML | 6.0.3 | 0.760 | YAML parser and emitter for Python |
| python-dateutil | 2.9.0.post0 | 0.751 | Extensions to the standard Python datetime module |
| opentelemetry-sdk | 1.44.0 | 0.707 | OpenTelemetry Python SDK |
| cffi | 2.1.1 | 0.671 | Foreign Function Interface for Python calling C code. |
| contourpy | 1.3.3 | 0.591 | Python library for calculating contours of 2D quadrilateral grids |
| rpds-py | 2026.6.3 | 0.590 | Python bindings to Rust's persistent data structures (rpds) |
| tzdata | 2026.3 | 0.582 | Provider of IANA time zone data |
| charset-normalizer | 3.5.1 | 0.565 | The Real First Universal Charset Detector. Open, modern and actively maintained alternative to Chardet. |
| packaging | 26.3 | 0.500 | Core utilities for Python packages |
| markdown-it-py | 4.2.0 | 0.498 | Python port of markdown-it. Markdown parsing, done right! |
| Jinja2 | 3.1.6 | 0.497 | A very fast and expressive template engine. |
| jsonschema | 4.26.0 | 0.467 | An implementation of JSON Schema validation for Python |
| attrs | 26.1.0 | 0.462 | Classes Without Boilerplate |
| urllib3 | 2.7.0 | 0.433 | HTTP library with thread-safe connection pooling, file post, and more. |
| click | 8.4.2 | 0.429 | Composable command line interface toolkit |
| pycparser | 3.0 | 0.401 | C parser in Python |
| tqdm | 4.70.0 | 0.390 | Fast, Extensible Progress Meter |
| opentelemetry-api | 1.44.0 | 0.372 | OpenTelemetry Python API |
| typing_extensions | 4.16.0 | 0.366 | Backported and Experimental Type Hints for Python 3.9+ |
| pyannote-core | 6.0.1 | 0.361 | Advanced data structures for handling temporal segments with attached labels |
| pytorch-metric-learning | 2.9.0 | 0.348 | The easiest way to use deep metric learning in your application. Modular, flexible, and extensible. Written in PyTorch. |
| idna | 3.19 | 0.338 | Internationalized Domain Names in Applications (IDNA) |
| pyannote-database | 6.1.1 | 0.308 | Interface to multimedia databases and experimental protocols |
| yarl | 1.24.5 | 0.305 | Yet another URL library |
| rembg | 2.0.81 | 0.303 | Remove image background |
| httpcore2 | 2.9.1 | 0.299 | A minimal low-level HTTP client. |
| filelock | 3.29.0 | 0.298 | A platform independent file lock. |
| torch-audiomentations | 0.12.0 | 0.289 | A Pytorch library for audio data augmentation. Inspired by audiomentations. Useful for deep learning. |
| sortedcontainers | 2.4.0 | 0.285 | Sorted Containers -- Sorted List, Sorted Dict, Sorted Set |
| Mako | 1.4.1 | 0.281 | A super-fast templating language that borrows the best ideas from the existing templating languages. |
| pyannote-metrics | 4.1 | 0.273 | A toolkit for reproducible evaluation, diagnostic, and error analysis of speaker diarization systems |
| opentelemetry-proto | 1.44.0 | 0.273 | OpenTelemetry Python Proto |
| pooch | 1.9.0 | 0.265 | A friend to fetch your data files |
| greenlet | 3.5.4 | 0.257 | Lightweight in-process concurrent programming |
| certifi | 2026.7.22 | 0.252 | Python package for providing Mozilla's CA Bundle. |
| einops | 0.8.2 | 0.252 | A new flavour of deep learning operations |
| h2 | 4.4.1 | 0.246 | Pure-Python HTTP/2 protocol implementation |
| supertonic | 1.3.1 | 0.241 | High-quality Text-to-Speech synthesis with ONNX Runtime |
| requests | 2.34.2 | 0.235 | Python HTTP for Humans. |
| hpack | 4.2.0 | 0.221 | Pure-Python HPACK header encoding |
| platformdirs | 4.11.3 | 0.200 | A small Python package for determining appropriate platform-specific dirs, e.g. a `user data dir`. |
| asteroid-filterbanks | 0.4.0 | 0.187 | Asteroid's filterbanks |
| kiwisolver | 1.5.0 | 0.184 | A fast implementation of the Cassowary constraint solver |
| lightning-utilities | 0.15.3 | 0.139 | Lightning toolbox for across the our ecosystem. |
| threadpoolctl | 3.6.0 | 0.132 | threadpoolctl |
| multidict | 6.7.1 | 0.130 | multidict implementation |
| referencing | 0.37.0 | 0.125 | JSON Referencing + Python |
| julius | 0.2.8 | 0.122 | Nice DSP sweets: resampling, FFT Convolutions. All with PyTorch, differentiable and with CUDA support. |
| pyannote-pipeline | 4.0.0 | 0.118 | Tunable pipelines |
| frozenlist | 1.8.0 | 0.109 | A list-like structure which implements collections.abc.MutableSequence |
| h11 | 0.16.0 | 0.104 | A pure-Python, bring-your-own-I/O implementation of HTTP/1.1 |
| propcache | 0.5.2 | 0.099 | Accelerated property cache |
| wheel | 0.48.0 | 0.097 | Command line tool for manipulating wheel files |
| onnxruntime | 1.29.0 | 0.094 | ONNX Runtime is a runtime accelerator for Machine Learning models |
| opentelemetry-exporter-otlp-proto-http | 1.44.0 | 0.092 | OpenTelemetry Collector Protobuf over HTTP Exporter |
| typing-inspection | 0.4.2 | 0.091 | Runtime typing introspection tools |
| flatbuffers | 25.12.19 | 0.088 | The FlatBuffers serialization format for Python |
| six | 1.17.0 | 0.085 | Python 2 and 3 compatibility utilities |
| defusedxml | 0.7.1 | 0.084 | XML bomb protection for Python stdlib modules |
| opentelemetry-exporter-otlp-proto-common | 1.44.0 | 0.073 | OpenTelemetry Protobuf encoding |
| truststore | 0.10.4 | 0.062 | Verify certificates using native system trust stores |
| opentelemetry-exporter-otlp-proto-grpc | 1.44.0 | 0.060 | OpenTelemetry Collector Protobuf over gRPC Exporter |
| annotated-types | 0.8.0 | 0.057 | Reusable constraint types to use with typing.Annotated |
| colorlog | 6.12.0 | 0.052 | Add colours to the output of Python's logging module. |
| colorama | 0.4.6 | 0.051 | Cross-platform colored terminal text. |
| jsonschema-specifications | 2025.9.1 | 0.049 | The JSON Schema meta-schemas and vocabularies, exposed as a Registry |
| cycler | 0.12.1 | 0.049 | Composable style cycles |
| mdurl | 0.1.2 | 0.043 | Markdown URL utilities |
| hyperframe | 6.1.0 | 0.041 | Pure-Python HTTP/2 framing |
| aiohappyeyeballs | 2.7.1 | 0.040 | Happy Eyeballs for asyncio |
| MarkupSafe | 3.0.3 | 0.037 | Safely add untrusted strings to HTML/XML markup. |
| lazy-loader | 0.5 | 0.034 | Makes it easy to load subpackages and functions on demand. |
| pyannoteai-sdk | 0.4.0 | 0.026 | Official pyannoteAI Python SDK |
| shellingham | 1.5.4 | 0.021 | Tool to Detect Surrounding Shell |
| torch_pitch_shift | 1.2.5 | 0.020 |  |
| aiosignal | 1.4.0 | 0.018 | aiosignal: a list of registered asynchronous callbacks |
| opentelemetry-exporter-otlp | 1.44.0 | 0.015 | OpenTelemetry Collector Exporters |
| primePy | 1.3 | 0.013 | This module contains several useful functions to work with prime numbers. from primePy import primes |
| annotated-doc | 0.0.5 | 0.012 | Document parameters, class attributes, return types, and variables inline, with Annotated. |
| Unattributed |  | 0.000 |  |
