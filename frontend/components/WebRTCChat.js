import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";

// Add function to convert markdown-like syntax to HTML with styled spans
const parseMarkdown = (text) => {
  if (!text) return '';
  
  // Process MCQ format with interactive buttons
  if (text.includes("multiple-choice questions") || text.includes("MCQ") || /\d+\.\s+.+\n[A-D]\)\s+/.test(text)) {
    // Check if text contains numbered questions with A), B), C), D) options format
    const mcqPattern = /\d+\.[\s\n]+.*[\s\n]+(?:(?:[-\s]*[A-D][\s\)\.:\]][\s]*.*[\s\n]*){2,})/g;
    
    if (mcqPattern.test(text) || /\d+\.\s+.+\n[A-D]\)\s+/.test(text)) {
      // Process the MCQs and generate interactive HTML
      
      // Always ensure the script is present for the current page
      const mcqScript = `
        <script>
          if (!window.mcqScriptLoaded) {
            window.mcqScriptLoaded = true;
            
            window.selectMcqOption = function(option, questionId) {
              // Find the parent question container
              const question = option.closest('.mcq-question');
              if (!question) return;
              
              // Remove selected class from all options in this question
              const options = question.querySelectorAll('.mcq-option');
              options.forEach(opt => opt.classList.remove('selected', 'correct', 'incorrect'));
              
              // Add selected class to clicked option
              option.classList.add('selected');
              
              // Check if correct
              const isCorrect = option.getAttribute('data-correct') === 'true';
              const feedback = question.querySelector('.mcq-feedback');
              
              if (isCorrect) {
                option.classList.add('correct');
                feedback.innerHTML = '<div class="correct-feedback"><span>✓</span> <span>CORRECT</span></div>';
              } else {
                option.classList.add('incorrect');
                feedback.innerHTML = '<div class="incorrect-feedback"><span>✗</span> <span>INCORRECT</span></div>';
                
                // Show the correct answer
                options.forEach(opt => {
                  if (opt.getAttribute('data-correct') === 'true') {
                    opt.classList.add('correct');
                  }
                });
              }
              
              // Ensure the feedback is visible by scrolling if needed
              setTimeout(() => {
                feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }, 100);
            };
            
            // Fix for any initialization issues - reattach event handlers if needed
            document.addEventListener('DOMContentLoaded', function() {
              document.querySelectorAll('.mcq-option').forEach(option => {
                const letter = option.querySelector('.mcq-option-letter').textContent;
                option.onclick = function() {
                  window.selectMcqOption(this, letter);
                };
              });
            });
          }
        </script>
      `;
      
      // Style tag for MCQ styling
      const mcqStyles = `
        <style id="mcq-styles">
          .mcq-container {
            margin: 16px 0;
            border-left: 2px solid rgba(59, 130, 246, 0.3);
            padding-left: 8px;
          }
          .mcq-question {
            background: rgba(20, 20, 30, 0.3);
            border-radius: 8px;
            margin-bottom: 24px;
            padding: 16px;
            border: 1px solid rgba(60, 60, 80, 0.4);
            border-left: 2px solid rgba(59, 130, 246, 0.5);
          }
          .mcq-case-title {
            font-family: monospace;
            font-weight: 500;
            color: rgba(180, 180, 220, 0.9);
            margin-bottom: 12px;
            padding: 4px 8px;
            padding-bottom: 8px;
            border-bottom: 1px solid rgba(80, 80, 120, 0.3);
            font-size: 0.95em;
            background: rgba(40, 40, 80, 0.2);
            border-radius: 4px;
          }
          .mcq-question-wrapper {
            display: flex;
            margin-bottom: 10px;
          }
          .mcq-question-number {
            font-weight: bold;
            color: rgb(59, 130, 246);
            margin-right: 8px;
            display: inline-block;
            font-family: monospace;
          }
          .mcq-question-text {
            font-weight: 500;
            display: inline;
            font-family: monospace;
          }
          .mcq-options {
            display: grid;
            gap: 8px;
            margin-top: 16px;
            margin-bottom: 8px;
          }
          .mcq-option {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 12px;
            border-radius: 6px;
            background: rgba(30, 30, 40, 0.5);
            cursor: pointer;
            transition: all 0.2s;
            border: 1px solid rgba(60, 60, 70, 0.5);
            user-select: none;
          }
          .mcq-option:hover {
            background: rgba(40, 40, 60, 0.7);
            border-color: rgba(59, 130, 246, 0.3);
            transform: translateX(2px);
          }
          .mcq-option-letter {
            background: rgba(50, 50, 70, 0.7);
            color: rgba(180, 180, 220, 0.9);
            font-family: monospace;
            width: 28px;
            height: 28px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 4px;
            font-weight: bold;
            flex-shrink: 0;
          }
          .mcq-option-text {
            flex: 1;
            line-height: 1.4;
          }
          .mcq-option.selected {
            outline: 2px solid rgba(59, 130, 246, 0.7);
            background: rgba(40, 50, 80, 0.5);
          }
          .mcq-option.correct {
            background: rgba(20, 80, 20, 0.3);
            border-color: rgba(20, 180, 20, 0.5);
          }
          .mcq-option.incorrect {
            background: rgba(80, 20, 20, 0.3);
            border-color: rgba(180, 20, 20, 0.5);
          }
          .mcq-feedback {
            margin-top: 12px;
            font-weight: 500;
            min-height: 24px;
            padding: 6px 0;
          }
          .correct-feedback {
            color: rgba(20, 200, 20, 0.9);
            font-family: monospace;
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .incorrect-feedback {
            color: rgba(200, 20, 20, 0.9);
            font-family: monospace;
            display: flex;
            align-items: center;
            gap: 6px;
          }
        </style>
      `;
      
      // First, attempt to extract the question and options separately
      // Try to identify each question
      const rawQuestions = text.match(/(\d+)\.[\s\n]+.*(?:[\s\n]+[A-D]\)[\s\n]*.*){2,}?(?=\n\s*\d+\.|\n\n|$)/gs) || [];
      
      if (rawQuestions.length > 0) {
        // Process each question and replace with interactive format
        for (const rawQuestion of rawQuestions) {
          // Extract question number and text
          const questionMatch = rawQuestion.match(/(\d+)\.[\s\n]+(.*?)(?=[\s\n]+[A-D]\))/s);
          if (!questionMatch) continue;
          
          const questionNumber = questionMatch[1];
          const questionText = questionMatch[2].trim();
          
          // Create question container
          const questionContainer = `
            <div class="mcq-question" id="question-${questionNumber}">
              <div class="mcq-question-number">${questionNumber}.</div>
              <div class="mcq-question-text">${questionText}</div>
              <div class="mcq-options">
          `;
          
          // Extract all options
          const optionsMatches = [...rawQuestion.matchAll(/([A-D])\)[\s\n]*(.*?)(?=[\s\n]+[A-D]\)|$)/gs)];
          const optionsHtml = optionsMatches.map(match => {
            const letter = match[1];
            const optionText = match[2].trim();
            const isCorrect = optionText.includes("(Correct)") || /\(True\)|\(Right\)|\(✓\)|✓/.test(optionText);
            const cleanText = optionText.replace(/\s*\((Correct|True|Right|✓)\)|\s*✓/g, '').trim();
            
            return `
              <div class="mcq-option" data-correct="${isCorrect}" onclick="selectMcqOption(this, '${letter}')">
                <div class="mcq-option-letter">${letter}</div>
                <div class="mcq-option-text">${cleanText}</div>
              </div>
            `;
          }).join('');
          
          // Close the question container
          const fullQuestionHtml = `${questionContainer}${optionsHtml}</div><div class="mcq-feedback"></div></div>`;
          
          // Replace the raw question with the interactive HTML
          text = text.replace(rawQuestion, fullQuestionHtml);
        }
      } else {
        // Improved case detection for formats in the screenshot
        const caseQuestions = [];
        // Match case-style questions like in the screenshot (with case title and question)
        const caseMatches = text.match(/([^\n]+)\n(\d+)\.\s+([^\n]+)(?:\n[A-D]\)[\s\n]*[^\n]+){2,}/gs) || [];
        
        caseMatches.forEach(caseMatch => {
          const caseTitle = caseMatch.match(/^([^\n]+)/)[1].trim();
          const questionMatch = caseMatch.match(/(\d+)\.\s+([^\n]+)/);
          if (!questionMatch) return;
          
          const questionNumber = questionMatch[1];
          const questionText = questionMatch[2].trim();
          
          // Create question container with case title
          const questionContainer = `
            <div class="mcq-question" id="question-${questionNumber}">
              <div class="mcq-case-title">${caseTitle}</div>
              <div class="mcq-question-wrapper">
                <div class="mcq-question-number">${questionNumber}.</div>
                <div class="mcq-question-text">${questionText}</div>
              </div>
              <div class="mcq-options">
          `;
          
          // Extract all options
          const optionsMatches = [...caseMatch.matchAll(/([A-D])\)([\s\n]*)(.*?)(?=[\s\n]+[A-D]\)|$)/gs)];
          const optionsHtml = optionsMatches.map(match => {
            const letter = match[1];
            const optionText = match[3].trim();
            const isCorrect = optionText.includes("(Correct)") || /\(True\)|\(Right\)|\(✓\)|✓/.test(optionText);
            const cleanText = optionText.replace(/\s*\((Correct|True|Right|✓)\)|\s*✓/g, '').trim();
            
            return `
              <div class="mcq-option" data-correct="${isCorrect}" onclick="selectMcqOption(this, '${letter}')">
                <div class="mcq-option-letter">${letter}</div>
                <div class="mcq-option-text">${cleanText}</div>
              </div>
            `;
          }).join('');
          
          // Close the question container
          const fullQuestionHtml = `${questionContainer}${optionsHtml}</div><div class="mcq-feedback"></div></div>`;
          
          // Add to list of processed questions
          caseQuestions.push({
            original: caseMatch,
            processed: fullQuestionHtml
          });
        });
        
        // Replace all processed case questions in the text
        caseQuestions.forEach(q => {
          text = text.replace(q.original, q.processed);
        });
        
        // If we didn't process any case questions, fall back to the default pattern
        if (caseQuestions.length === 0) {
          // Fallback to the original regex-based replacement approach
          // Replace each question with interactive format
          text = text.replace(/(\d+)\.[\s\n]+(.*?)(?=(?:[\s\n]+[-\s]*[A-D][\s\)\.:\]][\s]*.*))/gs, (match, number, question) => {
            return `
              <div class="mcq-question" id="question-${number}">
                <div class="mcq-question-number">${number}.</div>
                <div class="mcq-question-text">${question.trim()}</div>
              <div class="mcq-options">
            `;
          });
          
          // Process each option separately with improved matching
          text = text.replace(/([A-D])[\s\)\.:\]]([\s\n]*)(.*?)(?=[\s\n]+[A-D][\s\)\.:\]][\s]*|[\s\n]+\d+\.|\n\n|$)/gs, (match, letter, spacing, optionText) => {
            const isCorrect = optionText.includes("(Correct)") || /\(True\)|\(Right\)|\(✓\)|✓/.test(optionText);
            const cleanText = optionText.replace(/\s*\((Correct|True|Right|✓)\)|\s*✓/g, '').trim();
            
            return `
                <div class="mcq-option" data-correct="${isCorrect}" onclick="selectMcqOption(this, '${letter}')">
                  <div class="mcq-option-letter">${letter}</div>
                  <div class="mcq-option-text">${cleanText}</div>
                </div>
            `;
          });
          
          // Close each question with feedback div and options container
          text = text.replace(/((?:<div class="mcq-option"[^>]*>[^<]*<\/div>[^<]*<div class="mcq-option-letter">[^<]*<\/div>[^<]*<div class="mcq-option-text">[^<]*<\/div>[^<]*<\/div>[\s\n]*)+)/g, 
            '$1</div><div class="mcq-feedback"></div></div>'
          );
        }
      }
      
      // Wrap the entire MCQ section in a div
      text = `<div class="mcq-container">${text}</div>`;
      
      // Add the script and styles directly to the content
      text = mcqScript + mcqStyles + text;
      
      // No need to use document.createElement anymore as we include everything in the HTML
    }
  }
  
  // Handle special formatting for pitch deck section headers like "### 1. **Clarify the Problem Statement**"
  text = text.replace(/^###\s+(\d+)\.\s+\*\*([^*]+)\*\*$/gm, 
    '<div class="pitch-item">' + 
    '<div class="pitch-item-number">$1</div>' +
    '<div class="pitch-item-title">$2</div></div>'
  );
  
  // Handle special formatting for pitch deck bullet points like "- **Visualize Challenges**: Use infographics..."
  text = text.replace(/^-\s+\*\*([^:*]+)\*\*:\s+(.+)$/gm, 
    '<div class="pitch-subitem">' +
    '<div class="pitch-subitem-bullet">•</div>' +
    '<div class="flex-1">' +
    '<span class="pitch-subitem-title">$1:</span> ' +
    '<span class="text-neutral-300">$2</span>' +
    '</div></div>'
  );
  
  // Handle regular headers
  text = text.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
  text = text.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>');
  text = text.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');
  
  // Handle code blocks (```code```)
  text = text.replace(/```([^`]*)```/g, '<pre>$1</pre>');
  
  // Handle bold (replace **text** or __text__ with <strong>)
  text = text.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, '<strong>$1$2</strong>');
  
  // Handle italics (replace *text* or _text_ with <em>)
  text = text.replace(/\*([^*]+)\*|_([^_]+)_/g, '<em>$1$2</em>');
  
  // Handle numbered lists (replace "1. " with styled list items)
  text = text.replace(/^(\d+)\.\s+(.+)$/gm, '<div class="flex gap-2 my-1 items-baseline">' +
    '<span class="text-blue-400 font-medium min-w-[20px] text-right">$1.</span>' +
    '<span class="flex-1">$2</span></div>');
  
  // Handle bullet points (replace "- " with styled list items)
  // Only process lines that haven't already been processed by more specific rules
  text = text.replace(/^-\s+([^<].+)$/gm, '<div class="flex gap-2 my-1">' +
    '<span class="text-blue-400 min-w-[12px]">•</span>' +
    '<span class="flex-1">$1</span></div>');
  
  // Convert line breaks to <br/>
  text = text.replace(/\n/g, '<br/>');
  
  return text;
};

const safeConsoleError = (...args) => {
  try {
    console.error(...args);
  } catch (e) {
    // Fallback if console.error is not available or throws
    try {
      console.log('Error:', ...args);
    } catch (_) {
      // Last resort - ignore if even console.log fails
    }
  }
};

export default function WebRTCChat({ analysis, pdfContent, initialSessionId = null }) {
  // Ensure analysis and pdfContent are strings
  const safeAnalysis = typeof analysis === 'object' ? JSON.stringify(analysis) : analysis || '';
  const safePdfContent = typeof pdfContent === 'object' ? JSON.stringify(pdfContent) : pdfContent || '';
  
  const [pc, setPc] = useState(null);
  const [dataChannel, setDataChannel] = useState(null);
  const [ephemeralKey, setEphemeralKey] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [aiResponse, setAiResponse] = useState("");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi there! I'm your AD ASTRA Assistant. You can ask me any questions about education, or upload a document you'd like to analyze." }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [useRestApi, setUseRestApi] = useState(!!initialSessionId); // Use REST API by default if we have a session ID
  const [showDocumentPanel, setShowDocumentPanel] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const documentContentRef = useRef(safePdfContent); // Store document content in ref
  const initialMessageSentRef = useRef(false);
  const webRtcFailedRef = useRef(false);
  const retryTimeoutRef = useRef(null);
  const initialLoadRef = useRef(true);
  const documentUploadedRef = useRef(false);
  const [isRealTimeConversation, setIsRealTimeConversation] = useState(false);
  const mediaStreamRef = useRef(null);
  const audioElementRef = useRef(null);

  // Add drag-and-drop file upload functionality
  const [isDragging, setIsDragging] = useState(false);
  const fileInputChatRef = useRef(null);
  
  // Function to handle document upload from the chat interface
  const handleChatDocumentUpload = async (file) => {
    if (!file) return;
    
    try {
      setIsProcessing(true);
      
      // Create form data for upload
      const formData = new FormData();
      formData.append("document", file);
      
      // Send the file to the server
      const response = await axios.post("http://localhost:8001/analyze_document", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 60000, // 60 second timeout
      });
      
      // Handle successful upload
      if (response.data) {
        // Extract text from response
        let extractedText = "";
        
        if (response.data.extracted_text) {
          extractedText = response.data.extracted_text;
        } else if (typeof response.data === 'string') {
          extractedText = response.data;
        }
        
        // Add message about successful upload
        setMessages(prev => [...prev, { 
          role: "user", 
          content: `I've uploaded a document: ${file.name}` 
        }]);
        
        // Update document reference
        documentContentRef.current = extractedText;
        documentUploadedRef.current = true;
        setShowDocumentPanel(true);
        
        // Add AI response acknowledging the upload
        setMessages(prev => [...prev, { 
          role: "assistant", 
          content: `I've received your document "${file.name}". What would you like to know about it?` 
        }]);
        
        // Store the session ID if provided
        if (response.data.session_id) {
          setSessionId(response.data.session_id);
        }
      }
    } catch (error) {
      console.error("Error uploading document:", error);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `I encountered an error processing your document: ${error.message || "Unknown error"}. Please try again.`
      }]);
    } finally {
      setIsProcessing(false);
    }
  };
  
  // Handle file drop event
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      handleChatDocumentUpload(file);
    }
  };
  
  // Handle file input change
  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      handleChatDocumentUpload(file);
    }
  };
  
  // Handle drag events
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  
  const handleDragLeave = () => {
    setIsDragging(false);
  };

  // Global function to fetch ephemeral key with improved logging
  const fetchEphemeralKey = useCallback(async () => {
    try {
      console.log("FETCH KEY: Attempting to fetch ephemeral key for real-time WebRTC...");
      const response = await fetch("http://localhost:8001/session");
      
      console.log(`FETCH KEY: Server responded with status ${response.status}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        safeConsoleError(`FETCH KEY ERROR: Server responded with ${response.status}`, errorText);
        setConnectionError(`Server error (${response.status}). Using REST API fallback.`);
        setUseRestApi(true);
        webRtcFailedRef.current = true;
        return null;
      }
      
      const data = await response.json();
      console.log("FETCH KEY: Response data structure:", Object.keys(data));
      
      if (data.client_secret) {
        console.log("FETCH KEY SUCCESS: Received valid ephemeral key");
        setEphemeralKey(data.client_secret);
        setConnectionError("");
        return data.client_secret;
      } else if (data.error) {
        safeConsoleError("FETCH KEY ERROR: Server returned error:", data.error);
        setConnectionError(`Server error: ${data.error}. Using REST API fallback.`);
        setUseRestApi(true);
        webRtcFailedRef.current = true;
        return null;
      } else {
        safeConsoleError("FETCH KEY ERROR: Invalid response format", data);
        setConnectionError("Failed to get session key. Using REST API fallback.");
        setUseRestApi(true);
        webRtcFailedRef.current = true;
        return null;
      }
    } catch (error) {
      safeConsoleError("FETCH KEY ERROR: Exception while fetching session key:", error);
      setConnectionError(`Error connecting to server: ${error.message}. Using REST API fallback.`);
      setUseRestApi(true);
      webRtcFailedRef.current = true;
      return null;
    }
  }, []);

  // Update ref when props change
  useEffect(() => {
    documentContentRef.current = safePdfContent;
    
    // Check if document has been uploaded
    if (safePdfContent && safePdfContent.length > 0) {
      documentUploadedRef.current = true;
      setShowDocumentPanel(true);
    }
  }, [safePdfContent]);

  // Initialize with provided messages if analysis is present
  useEffect(() => {
    if (initialLoadRef.current && safeAnalysis && safeAnalysis.length > 0) {
      initialLoadRef.current = false;
      documentUploadedRef.current = true;
      
      // Add a message from the initial analysis if available
      if (analysis && typeof analysis === 'string' && analysis.trim() !== '') {
        setMessages([
          { role: "assistant", content: "Hi there! I'm your AD ASTRA Assistant. You can ask me any questions about education, or upload a document you'd like to analyze." }
        ]);
      }
    }
  }, [analysis]);

  // Set the session ID if provided as a prop
  useEffect(() => {
    if (initialSessionId && initialSessionId !== sessionId) {
      setSessionId(initialSessionId);
      setUseRestApi(true);
    }
  }, [initialSessionId]);

  // Setup audio element on mount
  useEffect(() => {
    // Create audio element once on component mount
    if (!audioElementRef.current) {
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      audioEl.controls = false; // Set to true for debugging
      audioEl.id = "alloy-voice-output";
      document.body.appendChild(audioEl);
      audioElementRef.current = audioEl;
      
      console.log("Audio element created with ID:", audioEl.id);
    }
    
    return () => {
      // Clean up audio element on unmount
      if (audioElementRef.current) {
        audioElementRef.current.remove();
        audioElementRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // Initialize speech recognition
    if (window.SpeechRecognition || window.webkitSpeechRecognition) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      // Add language selection - default to English
      recognitionRef.current.lang = 'en-US';
      
      // Reference to store the timer for detecting speech pauses
      const speechPauseTimerRef = { current: null };
      // Reference to store the timer for auto-stopping after extended silence
      const autoStopTimerRef = { current: null };
      
      recognitionRef.current.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(result => result[0])
          .map(result => result.transcript)
          .join('');
          
        setInputMessage(transcript);
        
        // Clear existing timers
        if (speechPauseTimerRef.current) {
          clearTimeout(speechPauseTimerRef.current);
        }
        if (autoStopTimerRef.current) {
          clearTimeout(autoStopTimerRef.current);
        }
        
        // Set a new timer to detect pauses in speech (1.5 seconds of silence)
        speechPauseTimerRef.current = setTimeout(() => {
          // Check if the transcript is not empty and we're still listening
          if (transcript.trim() && isListening) {
            // Send the message when the user pauses speaking
            sendMessage(transcript);
            // Clear input to prepare for next sentence
            setInputMessage("");
            // Don't stop recognition, just let it continue for the next sentence
          }
        }, 1500);
        
        // Set auto-stop timer (10 seconds of silence)
        autoStopTimerRef.current = setTimeout(() => {
          if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            // Clear the auto-stop timer
            autoStopTimerRef.current = null;
          }
        }, 10000);
      };
      
      recognitionRef.current.onend = () => {
        if (isListening) {
          // If the user has said something, send it before restarting recognition
          if (inputMessage.trim()) {
            sendMessage(inputMessage);
          }
          recognitionRef.current.start();
        }
      };
    }

    // Try WebRTC only if we don't already have a session ID
    if (!initialSessionId) {
      // Try WebRTC first, but set a timeout for fallback to REST API
      retryTimeoutRef.current = setTimeout(() => {
        if (!isConnected && !webRtcFailedRef.current) {
          console.log("WebRTC connection timeout, falling back to REST API");
          setConnectionError("WebRTC connection timeout. Using REST API fallback.");
          setUseRestApi(true);
          webRtcFailedRef.current = true;
        }
      }, 8000); // 8 second timeout

      fetchEphemeralKey();
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
      // Clean up speech recognition timers
      if (typeof speechPauseTimerRef !== 'undefined' && speechPauseTimerRef.current) {
        clearTimeout(speechPauseTimerRef.current);
      }
      if (typeof autoStopTimerRef !== 'undefined' && autoStopTimerRef.current) {
        clearTimeout(autoStopTimerRef.current);
      }
    };
  }, [initialSessionId, fetchEphemeralKey]);

  // Function to reinitialize WebRTC with voice mode
  const reinitializeWebRTCWithVoiceMode = useCallback(() => {
    console.log("Reinitializing WebRTC with voice mode");
    // Force the WebRTC connection to be reestablished with voice mode
    if (pc) {
      console.log("Closing existing WebRTC connection");
      pc.close();
    }
    setPc(null);
    
    // Set a short timeout before triggering reinitialization
    setTimeout(() => {
      setIsRealTimeConversation(true);
    }, 500);
  }, [pc]);

  useEffect(() => {
    console.log("WebRTC initialization effect triggered", {
      hasEphemeralKey: !!ephemeralKey, 
      useRestApi, 
      isRealTimeConversation
    });
    
    if (!ephemeralKey || useRestApi) return;

    async function initWebRTC() {
      try {
        // Clean up previous connection if it exists
        if (pc) {
          console.log("Closing existing WebRTC connection");
          pc.close();
        }

        console.log("Initializing new WebRTC connection");
        
        // Create peer connection with STUN servers
        const peerConnection = new RTCPeerConnection({
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        });

        // Handle incoming audio stream
        peerConnection.ontrack = (e) => {
          console.log("Received audio track from server", e.streams[0]);
          
          // Use our persistent audio element
          if (audioElementRef.current) {
            audioElementRef.current.srcObject = e.streams[0];
            
            // Try to play audio (handle autoplay policies)
            audioElementRef.current.play().catch(err => {
              console.error("Error playing audio:", err);
              // User interaction required for autoplay
              setMessages(prev => [...prev, {
                role: "assistant", 
                content: "Autoplay blocked. Please click anywhere on the page to enable Alloy voice."
              }]);
              
              // Add a one-time click handler to the document to enable audio
              const enableAudio = () => {
                audioElementRef.current.play().then(() => {
                  console.log("Audio playback started successfully");
                }).catch(playErr => {
                  console.error("Still couldn't play audio:", playErr);
                });
                document.removeEventListener("click", enableAudio);
              };
              document.addEventListener("click", enableAudio);
            });
          } else {
            console.error("Audio element not found for Alloy voice output");
          }
        };

        // Add local audio track for microphone input in the browser
        try {
          console.log("Requesting microphone access");
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
          console.log("Microphone access granted, adding audio track");
          
          // Ensure audio tracks are active
          const audioTracks = stream.getAudioTracks();
          
          if (audioTracks.length === 0) {
            throw new Error("No audio tracks found in microphone stream");
          }
          
          // Log details about each track
          audioTracks.forEach(track => {
            console.log(`Adding audio track: ${track.id}, enabled: ${track.enabled}, state: ${track.readyState}`);
            
            // Make sure track is enabled
            if (!track.enabled) {
              track.enabled = true;
              console.log(`Enabled audio track: ${track.id}`);
            }
            
            // Add the track to the peer connection
            peerConnection.addTrack(track, stream);
          });
          
          mediaStreamRef.current = stream;
        } catch (err) {
          safeConsoleError("Microphone error:", err);
          throw new Error("Microphone access required for voice mode");
        }

        // Set up data channel for sending and receiving events
        console.log("Creating data channel");
        const channel = peerConnection.createDataChannel("oai-events");
        
        channel.onopen = () => {
          console.log("✅ WebRTC Data Channel Opened");
          setIsConnected(true);
          setConnectionError("");
          
          // When the channel opens, update the session with voice configuration
          if (isRealTimeConversation) {
            console.log("Configuring voice session");
            
            // Send session.update event with correct parameters
            channel.send(JSON.stringify({
              type: "session.update",
              session: {
                input_modes: ["audio", "text"],
                output_modes: ["audio", "text"],
                voice: "alloy",
                turn_detection: {
                  type: "semantic_vad",
                  eagerness: "high",
                  create_response: true,
                  interrupt_response: true
                }
              }
            }));
            
            // Add initial welcome message
            setMessages(prev => [...prev, { 
              role: "assistant", 
              content: "Real-time conversation with Alloy voice active. You can speak naturally now." 
            }]);
            
            // Send a test message to kickstart Alloy voice
            setTimeout(() => {
              console.log("Sending test message to initialize Alloy voice");
              
              // First create a test conversation item
              channel.send(JSON.stringify({
                type: "conversation.item.create",
                item: {
                  type: "message",
                  role: "user",
                  content: [
                    {
                      type: "input_text",
                      text: "Hello Alloy, please say something to confirm voice is working"
                    }
                  ]
                }
              }));
              
              // Then request a response - this must be a separate message
              setTimeout(() => {
                channel.send(JSON.stringify({
                  type: "response.create"
                }));
              }, 200);
            }, 1000);
          }
        };

        channel.onclose = () => {
          console.log("WebRTC Data Channel Closed");
          setIsConnected(false);
          setConnectionError("Connection closed");
        };

        channel.onerror = (err) => {
          safeConsoleError("Data Channel Error:", err);
          setConnectionError("Connection error");
        };

        channel.onmessage = (event) => {
          console.log("Received message:", event.data);
          try {
            const data = JSON.parse(event.data);
            
            // Log all event types for debugging
            console.log(`Event type: ${data.type}`);
            
            // Handle session lifecycle events
            if (data.type === 'session.created') {
              console.log("Session created successfully", data.session);
              
              // Verify voice configuration when session is created
              if (isRealTimeConversation) {
                console.log("Voice session created, checking configuration");
                
                // Send voice configuration again after session is created to ensure it's applied
                setTimeout(() => {
                  console.log("Sending voice configuration after session creation");
                  channel.send(JSON.stringify({
                    type: "session.update",
                    session: {
                      input_modes: ["audio", "text"],
                      output_modes: ["audio", "text"],
                      voice: "alloy",
                      turn_detection: {
                        type: "semantic_vad",
                        eagerness: "high",
                        create_response: true,
                        interrupt_response: true
                      }
                    }
                  }));
                }, 300);
              }
            } else if (data.type === 'session.updated') {
              console.log("Session updated successfully", data.session);
              
              // Verify voice configuration after update
              if (isRealTimeConversation && data.session && data.session.voice === "alloy") {
                console.log("✅ Voice configuration update confirmed");
                
                // Send a test message after successful session update
                setTimeout(() => {
                  console.log("Sending test message after session update");
                  channel.send(JSON.stringify({
                    type: "conversation.item.create",
                    item: {
                      type: "message",
                      role: "user",
                      content: [
                        {
                          type: "input_text",
                          text: "Hello Alloy, please respond with your voice."
                        }
                      ]
                    }
                  }));
                  
                  // Then request a response
                  setTimeout(() => {
                    channel.send(JSON.stringify({
                      type: "response.create"
                    }));
                  }, 200);
                }, 500);
              }
            } else if (data.type === 'input_audio_buffer.speech_started') {
              console.log("User speech detected");
            } else if (data.type === 'input_audio_buffer.speech_stopped') {
              console.log("User speech ended");
            } else if (data.type === 'input_audio_buffer.committed') {
              console.log("Audio input committed");
            } else if (data.type === 'conversation.item.created') {
              console.log("Conversation item created", data.item);
            } else if (data.type === 'response.created') {
              console.log("Response generation started");
              setIsProcessing(true);
            } else if (data.type === 'response.text.delta') {
              // Update UI with streaming text
              setAiResponse(prev => prev + data.delta);
            } else if (data.type === 'response.audio.delta') {
              // Audio is handled automatically by WebRTC
              console.log("Receiving audio delta");
            } else if (data.type === 'response.done') {
              console.log("Response complete", data.response);
              setIsProcessing(false);
              setAiResponse("");
              
              // Get text content from the response
              let textContent = "I received your message.";
              try {
                if (data.response && data.response.output) {
                  // Find the message output item
                  const messageItem = data.response.output.find(item => 
                    item.type === 'message' && item.content
                  );
                  
                  if (messageItem && messageItem.content) {
                    // Find the text content part
                    const textPart = messageItem.content.find(part => 
                      part.type === 'text'
                    );
                    
                    if (textPart && textPart.text) {
                      textContent = textPart.text;
                    }
                  }
                }
              } catch (err) {
                console.error("Error parsing response content:", err);
              }
              
              // Add message to UI
              setMessages(prev => [...prev, { 
                role: "assistant", 
                content: textContent
              }]);
            } else if (data.type === 'error') {
              safeConsoleError("Server error:", data.error || data);
              setConnectionError(data.error?.message || "An error occurred");
              setIsProcessing(false);
            } else {
              console.log("Unhandled event type:", data.type, data);
            }
          } catch (e) {
            console.error("Error parsing server message:", e);
            try {
              // Try to handle plain text as a fallback
              setMessages(prev => [...prev, { 
                role: "assistant", 
                content: event.data 
              }]);
            } catch (err) {
              console.error("Error handling message:", err);
            }
          }
        };

        setDataChannel(channel);
        setPc(peerConnection);

        // Start the session using SDP - EXACTLY as in the documentation
        console.log("Creating offer");
        const offer = await peerConnection.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: false
        });
        await peerConnection.setLocalDescription(offer);

        // Construct the URL exactly as in the docs
        const baseUrl = "https://api.openai.com/v1/realtime";
        const model = "gpt-4o-realtime";  // Updated model name
        
        // Make sure voice parameters are included if in voice mode
        let url = `${baseUrl}?model=${model}`;
        if (isRealTimeConversation) {
          url += "&voice=alloy";
          console.log("Using voice mode URL with alloy voice");
        } else {
          console.log("Using standard WebRTC URL without voice");
        }
        
        console.log("Using URL:", url);
        
        const sdpResponse = await fetch(url, {
          method: "POST",
          body: peerConnection.localDescription.sdp,
          headers: {
            Authorization: `Bearer ${ephemeralKey}`,
            "Content-Type": "application/sdp"
          },
        });

        if (!sdpResponse.ok) {
          const errorText = await sdpResponse.text();
          console.error("SDP Response Error:", errorText);
          throw new Error(`Server error (${sdpResponse.status}): ${errorText}`);
        }

        const answer = {
          type: "answer",
          sdp: await sdpResponse.text(),
        };
        console.log("Received answer from server");
        await peerConnection.setRemoteDescription(answer);
        
        console.log("WebRTC connection established");

      } catch (error) {
        safeConsoleError("❌ Error initializing WebRTC:", error);
        setIsConnected(false);
        setConnectionError(`Connection error: ${error.message}`);
        setUseRestApi(true);
        webRtcFailedRef.current = true;
      }
    }

    initWebRTC();

    return () => {
      if (pc) {
        pc.close();
      }
    };
  }, [ephemeralKey, useRestApi, isRealTimeConversation]);

  // Updated REST API chat function with option to not add the user message to UI
  async function sendChatMessage(message, addToUI = true) {
    if (!message.trim()) return;
    
    try {
      setIsProcessing(true);
      
      // Only add user message to UI if requested (for document uploads, we show a simplified version)
      if (addToUI) {
        const userMessage = { role: "user", content: message };
        setMessages(prev => [...prev, userMessage]);
      }
      
      // Prepare the request body
      const requestBody = {
        message: message,
        session_id: sessionId || "default",
        include_document: true
      };
      
      // If first message and we have document content, include it
      if (!sessionId && documentContentRef.current && documentContentRef.current.length > 0) {
        // We already include the document in the prompt, so no need to modify the message
      }
      
      // Send the chat request
      const response = await axios.post("http://localhost:8001/chat", requestBody, {
        headers: { "Content-Type": "application/json" },
        timeout: 30000  // 30 second timeout
      });
      
      // Handle the response
      if (response.data && response.data.response) {
        const aiResponse = response.data.response;
        
        // Store the session ID for future requests
        if (response.data.session_id) {
          setSessionId(response.data.session_id);
        }
        
        // Add the AI response to the messages
        setMessages(prev => [...prev, { role: "assistant", content: aiResponse }]);
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (error) {
      safeConsoleError("Error sending chat message:", error);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `Sorry, I encountered an error: ${error.message || "Unknown error"}. Please try again.`
      }]);
    } finally {
      setIsProcessing(false);
      setInputMessage("");
      scrollToBottom();
    }
  }

  // Updated send message function for both voice and text modes
  function sendMessage(text) {
    if (!text.trim()) return;
    
    // Always add the user message to the UI
    const userMessage = { role: "user", content: text };
    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    
    if (useRestApi) {
      sendChatMessage(text, false); // Don't add user message since we already did
      return;
    }
    
    if (!isConnected || !dataChannel) {
      setConnectionError("Connection not available. Using REST API fallback.");
      setUseRestApi(true);
      webRtcFailedRef.current = true;
      sendChatMessage(text, false);
      return;
    }
    
    try {
      setIsProcessing(true);
      
      // Use proper message format based on mode
      if (isRealTimeConversation) {
        console.log("Sending message in real-time conversation mode:", text);
        
        // First create the conversation item with proper structure
        dataChannel.send(JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [
              {
                type: "input_text",
                text: text
              }
            ]
          }
        }));
        
        // Then request a response - this must be a separate message
        setTimeout(() => {
          console.log("Requesting response creation");
          dataChannel.send(JSON.stringify({
            type: "response.create"
          }));
        }, 100);
      } else {
        // For non-voice mode, use simple text
        dataChannel.send(text);
      }
      
      // Scroll to the latest message
      scrollToBottom();
    } catch (error) {
      safeConsoleError("Error sending message:", error);
      setConnectionError(`Failed to send message: ${error.message}. Using REST API fallback.`);
      setUseRestApi(true);
      webRtcFailedRef.current = true;
      // Try again with REST API
      sendChatMessage(text, false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (inputMessage.trim()) {
      sendMessage(inputMessage);
    }
  }

  // Start a real-time conversation with the AI
  function startRealTimeConversation() {
    console.log("startRealTimeConversation called", {
      isConnected,
      hasDataChannel: !!dataChannel,
      useRestApi,
      webRtcFailed: webRtcFailedRef.current
    });
    
    // Check if we have a valid WebRTC connection
    if (!isConnected || !dataChannel || useRestApi) {
      console.error("Cannot start real-time conversation: WebRTC not available");
      setConnectionError("Real-time conversation unavailable. Please check your connection.");
      
      // Attempt to establish WebRTC connection if not already failed
      if (!webRtcFailedRef.current && ephemeralKey) {
        console.log("Attempting to initiate WebRTC connection for real-time voice");
        reinitializeWebRTCWithVoiceMode();
      }
      
      return;
    }
    
    try {
      // Let the user know we're starting real-time mode with Alloy voice
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: "Starting real-time conversation with Alloy voice. Speak naturally and I'll respond in real-time." 
      }]);
      
      // Check if we're already in real-time mode
      if (!isRealTimeConversation) {
        console.log("Initializing real-time voice mode");
        
        // Force reinitialization of WebRTC with voice mode
        reinitializeWebRTCWithVoiceMode();
        
        // Check microphone permissions
        if (mediaStreamRef.current) {
          console.log("Microphone already initialized");
        } else {
          console.log("Requesting microphone access for real-time voice mode");
          navigator.mediaDevices.getUserMedia({ 
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            } 
          })
          .then(stream => {
            console.log("Microphone access granted for real-time voice mode");
            mediaStreamRef.current = stream;
          })
          .catch(err => {
            console.error("Error accessing microphone for real-time voice:", err);
            setConnectionError("Microphone access required for real-time voice conversation.");
          });
        }
      } else {
        console.log("Already in real-time voice mode");
      }
    } catch (error) {
      safeConsoleError("Error starting real-time conversation:", error);
      setConnectionError("Could not start real-time conversation. Please try again.");
      setIsRealTimeConversation(false);
    }
  }

  // Function to toggle voice input mode
  function toggleVoiceInput() {
    console.log("toggleVoiceInput called, current states:", { 
      isRealTimeConversation, 
      isListening, 
      isConnected,
      hasEphemeralKey: !!ephemeralKey,
      useRestApi
    });
    
    // If WebRTC failed previously but user is trying to use mic again, retry
    if (webRtcFailedRef.current) {
      console.log("Previous WebRTC failure detected, attempting to retry...");
      
      // Reset the failure flag so we can try again
      webRtcFailedRef.current = false;
      
      // Show message to user
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: "Attempting to restart real-time voice conversation. Please wait a moment..." 
      }]);
      
      // Try to fetch a new ephemeral key
      fetchEphemeralKey().then(key => {
        if (key) {
          // Start voice mode
          startRealTimeConversation();
        } else {
          // If still can't get a key, fall back to native speech recognition
          if (recognitionRef.current) {
            setIsListening(true);
            recognitionRef.current.start();
            setMessages(prev => [...prev, { 
              role: "assistant", 
              content: "Voice input activated. You can speak now." 
            }]);
          } else {
            setConnectionError("Voice recognition not supported in your browser.");
          }
        }
      });
      
      return;
    }
    
    if (isListening || isRealTimeConversation) {
      console.log("Stopping voice input mode");
      
      if (isRealTimeConversation) {
        console.log("Stopping real-time conversation mode");
        setIsRealTimeConversation(false);
        
        // Let the user know
        setMessages(prev => [...prev, { 
          role: "assistant", 
          content: "Real-time conversation with Alloy voice ended." 
        }]);
        
        // Clean up audio tracks
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach(track => track.stop());
          mediaStreamRef.current = null;
        }
        
        // Close connection to restart next time
        if (pc) {
          pc.close();
          setPc(null);
        }
      } else {
        // Handle stopping normal voice recognition
        console.log("Stopping normal voice recognition");
        recognitionRef.current?.stop();
        setIsListening(false);
        
        if (inputMessage.trim()) {
          sendMessage(inputMessage);
        }
      }
    } else {
      // Starting voice mode
      console.log("Starting voice mode");
      
      if (ephemeralKey && isConnected && !useRestApi) {
        // Start real-time voice conversation with WebRTC
        startRealTimeConversation();
      } else {
        // Use standard speech recognition regardless of connection state
        if (recognitionRef.current) {
          setIsListening(true);
          recognitionRef.current.start();
          setMessages(prev => [...prev, { 
            role: "assistant", 
            content: "Voice input activated. You can speak now." 
          }]);
        } else {
          setConnectionError("Voice recognition not supported in your browser.");
        }
      }
    }
  }

  // Helper function to retry WebRTC initialization
  function retryWebRTCInitialization() {
    console.log("Attempting to retry WebRTC initialization");
    webRtcFailedRef.current = false;
    setUseRestApi(false);
    fetchEphemeralKey();
  }

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Handle HTML content safely with error handling
  const renderContent = (content) => {
    try {
      return { __html: parseMarkdown(content) };
    } catch (error) {
      console.error("Error parsing markdown:", error);
      return { __html: content };
    }
  };

  // Make toggleVoiceInput available globally
  useEffect(() => {
    // Expose the function to window for external access
    window.webRTCChat = {
      toggleVoiceInput: () => toggleVoiceInput()
    };
    
    // Cleanup function
    return () => {
      delete window.webRTCChat;
    };
  }, []);

  return (
    <div 
      className="flex flex-col h-full bg-neutral-950 text-white overflow-hidden rounded-xl border border-neutral-800 shadow-xl relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 bg-blue-900/30 backdrop-blur-sm z-50 flex items-center justify-center border-2 border-blue-500 border-dashed rounded-xl">
          <div className="text-center p-8 bg-neutral-900/90 rounded-lg shadow-lg border border-blue-800/50">
            <svg className="w-20 h-20 text-blue-400 mx-auto mb-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            </svg>
            <h3 className="text-xl font-mono font-medium text-blue-300 mb-3">UPLOAD.DOCUMENT</h3>
            <p className="text-neutral-300 font-mono text-sm tracking-tight">Release to process and analyze</p>
          </div>
        </div>
      )}

      {/* Chat header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-900/50">
        <h2 className="text-xl font-bold font-mono tracking-tighter text-gradient">AD.ASTRA</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowDocumentPanel(!showDocumentPanel)}
            className={`px-3 py-1.5 rounded-full text-xs transition-all font-mono ${showDocumentPanel ? 'bg-purple-900/50 text-purple-300 border border-purple-800/50' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
          >
            {showDocumentPanel ? 'HIDE.DOC' : 'SHOW.DOC'}
          </button>
          <div className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 font-mono ${isRealTimeConversation ? 'bg-green-900/50 text-green-300 border border-green-800/50' : 'bg-neutral-800 text-neutral-400'}`}>
            {isRealTimeConversation ? (
              <>
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                <span>VOICE.ON</span>
              </>
            ) : null}
          </div>
          <button 
            onClick={() => setUseRestApi(!useRestApi)}
            className={`px-3 py-1.5 rounded-full text-xs transition-all font-mono ${useRestApi ? 'bg-blue-900/50 text-blue-300 border border-blue-800/50' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
          >
            {useRestApi ? 'API.MODE' : 'RTC.MODE'}
          </button>
        </div>
      </div>

      {/* Document panel - only shows when a document is uploaded */}
      {showDocumentPanel && documentUploadedRef.current && (
        <div className="border-b border-neutral-800 bg-neutral-900/30 p-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-mono font-medium text-blue-400 text-base">DOC.ANALYSIS</h3>
            <button 
              onClick={() => setShowDocumentPanel(false)}
              className="text-neutral-400 hover:text-white"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
          <div className="bg-neutral-800/50 rounded-lg p-4 max-h-36 overflow-y-auto custom-scrollbar text-sm text-neutral-300 font-mono">
            {safePdfContent.length > 1000 
              ? `${safePdfContent.substring(0, 1000)}...` 
              : safePdfContent}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button 
              onClick={() => {
                setInputMessage("Summarize this document");
                handleSubmit(new Event('submit'));
              }}
              className="text-xs bg-blue-900/40 hover:bg-blue-900/60 text-blue-300 px-4 py-1.5 rounded-full transition-all font-mono"
            >
              📝 SUMMARIZE
            </button>
            <button 
              onClick={() => {
                setInputMessage("Generate key points from this document");
                handleSubmit(new Event('submit'));
              }}
              className="text-xs bg-purple-900/40 hover:bg-purple-900/60 text-purple-300 px-4 py-1.5 rounded-full transition-all font-mono"
            >
              🔑 KEY_POINTS
            </button>
            <button 
              onClick={() => {
                setInputMessage("Generate questions based on this document");
                handleSubmit(new Event('submit'));
              }}
              className="text-xs bg-green-900/40 hover:bg-green-900/60 text-green-300 px-4 py-1.5 rounded-full transition-all font-mono"
            >
              ❓ QUESTIONS
            </button>
            <button 
              onClick={() => {
                setInputMessage("Explain complex concepts in this document");
                handleSubmit(new Event('submit'));
              }}
              className="text-xs bg-red-900/40 hover:bg-red-900/60 text-red-300 px-4 py-1.5 rounded-full transition-all font-mono"
            >
              🧠 CONCEPTS
            </button>
            <button 
              onClick={() => {
                setInputMessage("Generate multiple choice questions based on this document. Each question should be numbered with 4 options labeled A, B, C, D. Clearly mark the correct answer with '(Correct)' at the end. Format like this:\n\n1. Question text here?\nA) First option\nB) Second option\nC) Third option (Correct)\nD) Fourth option");
                handleSubmit(new Event('submit'));
              }}
              className="text-xs bg-yellow-900/40 hover:bg-yellow-900/60 text-yellow-300 px-4 py-1.5 rounded-full transition-all font-mono"
            >
              📊 MCQ.TEST
            </button>
          </div>
          <div className="mt-3">
            <span className="text-xs text-neutral-500 font-mono tracking-tight">
              INPUT.QUERY: Ask about document, generate MCQs, or select presets above
            </span>
          </div>
        </div>
      )}

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5 messages-container">
        {messages.map((message, index) => (
          <div key={index} className={`flex ${message.role === "assistant" ? "justify-start" : "justify-end"} animate-slide-up`}>
            <div className={`rounded-lg max-w-[90%] shadow-md ${
              message.role === "assistant" 
                ? "bg-neutral-800/80 text-white rounded-tl-none border-l-2 border-blue-500/30 p-5" 
                : "bg-blue-600/80 text-white rounded-tr-none border-r-2 border-blue-400/30 p-4"
            }`}>
              {message.role === "assistant" ? (
                <div 
                  className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-200 prose-headings:text-blue-300 prose-strong:text-white prose-strong:font-semibold formatted-message"
                  dangerouslySetInnerHTML={renderContent(message.content)}
                />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
              )}
            </div>
          </div>
        ))}
        {aiResponse && (
          <div className="flex justify-start animate-slide-up">
            <div className="p-5 rounded-lg max-w-[90%] bg-neutral-800/80 text-white rounded-tl-none border-l-2 border-blue-500/30 shadow-md">
              <div 
                className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-200 prose-headings:text-blue-300 prose-strong:text-white prose-strong:font-semibold formatted-message"
                dangerouslySetInnerHTML={renderContent(aiResponse)}
              />
              <div className="w-12 mt-3">
                <div className="typing-indicator">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
        <div className="text-center text-xs text-neutral-500 mt-4 font-mono tracking-tight">
          TYPE.MESSAGE || DRAG.DROP.DOCUMENT
        </div>
      </div>

      {/* Connection error message */}
      {connectionError && (
        <div className="px-6 py-4 bg-red-900/40 border-t border-red-800 text-red-200 text-sm flex items-center space-x-3">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-red-300">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="font-mono tracking-tight">SYS.ERROR: {connectionError}</p>
        </div>
      )}

      {/* Input area - Enhanced with better styling */}
      <form onSubmit={handleSubmit} className="p-6 border-t border-neutral-800 bg-neutral-900/30">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={isProcessing}
            placeholder="ENTER.QUERY..."
            className="w-full p-4 pr-28 rounded-full bg-neutral-800 text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/70 border border-neutral-700 hover:border-neutral-600 transition-all font-mono"
          />
          <div className="absolute right-3 flex items-center gap-3">
            <input
              type="file"
              id="chat-file-upload"
              ref={fileInputChatRef}
              className="hidden"
              onChange={handleFileInputChange}
              accept=".pdf,.txt,.docx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/tiff"
            />
            <label htmlFor="chat-file-upload">
              <button
                type="button"
                onClick={() => fileInputChatRef.current?.click()}
                className="p-2.5 rounded-full bg-neutral-700 text-white hover:bg-neutral-600 transition-colors focus:ring-1 focus:ring-offset-1 focus:ring-neutral-500"
                title="Upload document"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </button>
            </label>
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={isProcessing}
              className={`p-2.5 rounded-full transition-colors focus:ring-1 focus:ring-offset-1 focus:ring-blue-500 ${
                isListening
                  ? "bg-red-600 text-white"
                  : isRealTimeConversation
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-neutral-700 text-white hover:bg-neutral-600"
              }`}
              title={
                isListening
                  ? "Stop recording"
                  : "Start voice input"
              }
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
              </svg>
            </button>
            <button
              type="submit"
              disabled={!inputMessage.trim() || isProcessing}
              className={`p-2.5 rounded-full transition-colors focus:ring-1 focus:ring-offset-1 focus:ring-blue-500 ${
                !inputMessage.trim() || isProcessing
                  ? "bg-neutral-700 text-neutral-400 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
              title="Send message"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}