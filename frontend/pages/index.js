import { useState, useRef } from "react";
import axios from "axios";
import WebRTCChat from "../components/WebRTCChat";
import NotesComponent from "../components/NotesComponent";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileButton } from "@/components/ui/file-button";
import { IconButton } from "@/components/ui/icon-button";

export default function Home() {
  const [analysis, setAnalysis] = useState(null);
  const [pdfContent, setPdfContent] = useState("");
  const [fileInfo, setFileInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [inputMessage, setInputMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [chatStarted, setChatStarted] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Reset states
    setError(null);
    setIsLoading(true);
    setIsUploading(true);
    setAnalysis(null);
    setPdfContent("");
    
    // Check file type (improved validation)
    const validTypes = [
      'application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/tiff'
    ];
    
    const validExtensions = ['.pdf', '.txt', '.docx', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.tiff'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
      setError("Please upload a PDF, TXT, DOCX, or image file (PNG, JPG, etc.)");
      setIsLoading(false);
      setIsUploading(false);
      return;
    }
    
    // Capture file info for display
    setFileInfo({
      name: file.name,
      size: (file.size / 1024).toFixed(2) + " KB",
      type: file.type
    });

    // Create form data for upload
    const formData = new FormData();
    formData.append("document", file);

    try {
      // Send the file to the server with extended timeout
      const response = await axios.post("http://localhost:8001/analyze_document", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 60000, // 60 second timeout
      });
      
      // Handle various response formats
      let extractedText = "";
      let analysisResult = null;
      let chatSessionId = null;
      
      if (response.data) {
        const data = response.data;
        
        // Store session ID if provided
        if (data.session_id) {
          chatSessionId = data.session_id;
          setSessionId(data.session_id);
        }
        
        // Extract text from response
        if (data.extracted_text) {
          extractedText = data.extracted_text;
        } else if (typeof data === 'string') {
          extractedText = data;
        } else if (data.content) {
          extractedText = data.content;
        } else if (data.text) {
          extractedText = data.text;
        } else if (data.message) {
          extractedText = data.message;
        } else if (Array.isArray(data)) {
          extractedText = data
            .map(item => {
              if (typeof item === 'string') return item;
              if (item.content) return item.content;
              if (item.text) return item.text;
              return '';
            })
            .join("\n");
        }
        
        // Extract analysis from response
        if (data.analysis) {
          analysisResult = data.analysis;
        } else if (data.result) {
          analysisResult = data.result;
        } else {
          analysisResult = extractedText;
        }
      }
      
      // Add fallback content if nothing was extracted
      if (!extractedText || extractedText.trim() === '') {
        extractedText = "The document was processed, but no text content could be extracted.";
        analysisResult = "Document processed with no extractable text content.";
      }
      
      // Set the states with the extracted information
      setPdfContent(extractedText);
      setAnalysis(typeof analysisResult === 'object' ? JSON.stringify(analysisResult) : analysisResult || extractedText);
      setError(null);
      setChatStarted(true);
    } catch (error) {
      console.error("Error uploading file:", error);
      
      if (error.response) {
        setError(`Server error: ${error.response.status} - ${error.response.data?.message || "Unknown server error"}`);
      } else if (error.request) {
        setError("Server did not respond. Please check server connection.");
      } else {
        setError(`Error: ${error.message || "Unknown error occurred"}`);
      }
      
      setFileInfo(null);
    } finally {
      setIsLoading(false);
      setIsUploading(false);
    }
  };

  const handleReset = () => {
    setAnalysis(null);
    setPdfContent("");
    setFileInfo(null);
    setError(null);
    setSessionId(null);
    setChatStarted(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!inputMessage.trim()) return;
    
    try {
      setIsLoading(true);
      
      // Send direct message to the chatbot API
      const response = await axios.post("http://localhost:8001/chat", {
        message: inputMessage,
        session_id: sessionId || "default", 
        reset: false
      });
      
      if (response.data && response.data.response) {
        // If we get a response, show the full UI with WebRTCChat and NotesComponent
        const aiResponse = response.data.response;
        
        // Save the session ID for future requests
        if (response.data.session_id) {
          setSessionId(response.data.session_id);
        }
        
        // Set minimal data to display chat interface
        setPdfContent(inputMessage);
        setAnalysis(aiResponse);
        setError(null);
        setChatStarted(true);
        
        // Pass properly to WebRTCChat component which will display this message automatically
      } else {
        throw new Error("No valid response received from server");
      }
    } catch (error) {
      console.error("Error sending message:", error);
      setError(`Error: ${error.message || "Failed to communicate with the AI"}`);
    } finally {
      setInputMessage("");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-black text-white">
      {/* Header - Enhanced with better spacing and visual separation */}
      <header className="flex items-center justify-between px-8 py-4 border-b border-neutral-800 bg-black/90 sticky top-0 z-20 backdrop-blur-sm">
        <div className="flex items-center">
          <h1 className="text-2xl font-bold tracking-tighter text-gradient animate-text-shimmer font-mono">
            AD.ASTRA
          </h1>
          <div className="w-1 h-1 bg-blue-500 opacity-75 rounded-full ml-3"></div>
        </div>
        {chatStarted && (
          <Button 
            onClick={handleReset}
            variant="outline"
            size="sm"
            className="text-xs border-neutral-800 hover:bg-neutral-900 hover:border-blue-900/40 rounded-sm text-neutral-400 hover:text-blue-400 font-mono tracking-tight px-5 py-2"
          >
            RESET.SYSTEM
          </Button>
        )}
      </header>

      <div className="flex flex-1 w-full">
        <main className="flex-1 flex flex-col max-w-[1200px] mx-auto w-full">
          {!chatStarted ? (
            <div className="flex-1 flex flex-col items-center justify-center px-4 animate-slide-up pb-36">
              <div className="w-full max-w-3xl bg-neutral-900/60 backdrop-blur-sm border border-neutral-800 p-10 rounded-md shadow-lg">
                <div className="mb-10 text-center">
                  <h1 className="text-6xl font-bold tracking-tighter text-gradient animate-text-shimmer inline-block mx-auto font-mono">
                    AD ASTRA
                  </h1>
                </div>
                
                <h2 className="text-3xl font-mono uppercase tracking-wide mt-14 mb-20 text-center text-neutral-400 opacity-80">
                  <span className="text-sm block mb-2 text-blue-500 opacity-70">SYSTEM.READY</span>
                  Information Processing Interface
                </h2>
                
                {/* Document Upload Button */}
                <div className="mb-16 text-center">
                  <input
                    type="file"
                    id="landing-file-upload"
                    className="hidden"
                    onChange={handleFileUpload}
                    accept=".pdf,.txt,.docx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/tiff"
                    disabled={isLoading}
                  />
                  <label htmlFor="landing-file-upload" className="inline-flex items-center justify-center gap-3 py-5 px-10 bg-neutral-900/80 hover:bg-neutral-800 text-blue-400 hover:text-blue-300 text-lg font-medium rounded-md shadow-inner transition-all cursor-pointer border border-neutral-700 hover:border-blue-900/40 group backdrop-blur-sm relative overflow-hidden font-mono">
                    <span className="absolute inset-0 bg-gradient-to-r from-blue-900/10 to-purple-900/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="group-hover:animate-pulse">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span className="relative z-10 tracking-wide">UPLOAD.DOCUMENT</span>
                    <span className="absolute top-0 right-0 w-1 h-1 bg-blue-500 opacity-75 rounded-full group-hover:animate-ping"></span>
                  </label>
                  <p className="mt-3 text-neutral-500 text-xs font-mono tracking-tight">SYS.INGEST_DATA_MODULE || PDF • TXT • DOCX • IMAGE</p>
                </div>
                
                {/* Document analysis features */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16">
                  <div className="flex flex-col items-center bg-neutral-900/40 rounded-md p-5 border border-neutral-800 group hover:border-blue-900/30 transition-all">
                    <div className="w-14 h-14 rounded-md bg-blue-900/20 flex items-center justify-center mb-3 group-hover:bg-blue-900/30 transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500/80">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                        <polyline points="10 9 9 9 8 9" />
                      </svg>
                    </div>
                    <h3 className="text-sm font-mono text-blue-400 uppercase tracking-wider">SUMMARIZE.DOC</h3>
                    <p className="text-xs text-neutral-500 text-center mt-2 tracking-tight font-mono">Extract core data from target documents</p>
                  </div>
                  <div className="flex flex-col items-center bg-neutral-900/40 rounded-md p-5 border border-neutral-800 group hover:border-purple-900/30 transition-all">
                    <div className="w-14 h-14 rounded-md bg-purple-900/20 flex items-center justify-center mb-3 group-hover:bg-purple-900/30 transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-purple-500/80">
                        <polyline points="9 11 12 14 22 4" />
                        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                      </svg>
                    </div>
                    <h3 className="text-sm font-mono text-purple-400 uppercase tracking-wider">KEY.POINTS</h3>
                    <p className="text-xs text-neutral-500 text-center mt-2 tracking-tight font-mono">Identify critical information patterns</p>
                  </div>
                  <div className="flex flex-col items-center bg-neutral-900/40 rounded-md p-5 border border-neutral-800 group hover:border-green-900/30 transition-all">
                    <div className="w-14 h-14 rounded-md bg-green-900/20 flex items-center justify-center mb-3 group-hover:bg-green-900/30 transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-green-500/80">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    </div>
                    <h3 className="text-sm font-mono text-green-400 uppercase tracking-wider">GEN.QUESTIONS</h3>
                    <p className="text-xs text-neutral-500 text-center mt-2 tracking-tight font-mono">Create assessment frameworks</p>
                  </div>
                  <div className="flex flex-col items-center bg-neutral-900/40 rounded-md p-5 border border-neutral-800 group hover:border-red-900/30 transition-all">
                    <div className="w-14 h-14 rounded-md bg-red-900/20 flex items-center justify-center mb-3 group-hover:bg-red-900/30 transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-500/80">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                    </div>
                    <h3 className="text-sm font-mono text-red-400 uppercase tracking-wider">ANALYZE.CONCEPTS</h3>
                    <p className="text-xs text-neutral-500 text-center mt-2 tracking-tight font-mono">Decode complex information structures</p>
                  </div>
                </div>
                
                {/* MCQ Generation */}
                <div className="mb-16 bg-neutral-900/40 rounded-md p-6 border border-neutral-800 hover:border-yellow-900/30 transition-all group">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-md bg-yellow-900/20 flex items-center justify-center group-hover:bg-yellow-900/30 transition-colors">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-yellow-500/80">
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                        <circle cx="10" cy="8" r="2" />
                        <path d="M7 13h6m0 4h6" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-mono text-yellow-400 uppercase tracking-wider">MCQ.GENERATION</h3>
                      <p className="text-xs text-neutral-500 tracking-tight font-mono mt-1">Create assessment tests with multiple choice questions</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <button 
                      onClick={() => setInputMessage("Generate 5 basic multiple choice questions. Make sure each question is numbered and has 4 options labeled A, B, C, D. Clearly mark the correct answer with '(Correct)' at the end. For example:\n\n1. Question text here?\nA) First option\nB) Second option\nC) Third option (Correct)\nD) Fourth option")}
                      className="text-xs bg-yellow-900/30 hover:bg-yellow-900/40 text-yellow-300 px-4 py-2 rounded transition-all font-mono text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full"></span>
                        BASIC.MCQ.SET
                      </span>
                    </button>
                    <button 
                      onClick={() => setInputMessage("Generate 5 intermediate multiple choice questions with detailed explanations. Each question should be numbered with 4 options labeled A, B, C, D. Clearly mark the correct answer with '(Correct)' at the end. Format like this:\n\n1. Question text here?\nA) First option\nB) Second option\nC) Third option (Correct)\nD) Fourth option\n\nExplanation: Brief explanation of the correct answer.")}
                      className="text-xs bg-yellow-900/30 hover:bg-yellow-900/40 text-yellow-300 px-4 py-2 rounded transition-all font-mono text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full"></span>
                        ADVANCED.MCQ.SET
                      </span>
                    </button>
                    <button 
                      onClick={() => setInputMessage("Create a comprehensive test with 10 multiple choice questions. Each question should be numbered with 4 options labeled A, B, C, D. Clearly mark the correct answer with '(Correct)' at the end. Use this exact format:\n\n1. Question text here?\nA) First option\nB) Second option\nC) Third option (Correct)\nD) Fourth option")}
                      className="text-xs bg-yellow-900/30 hover:bg-yellow-900/40 text-yellow-300 px-4 py-2 rounded transition-all font-mono text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full"></span>
                        COMPLETE.TEST.MODULE
                      </span>
                    </button>
                  </div>
                </div>
                
                {/* Quick options - Renamed from prior implementation */}
                <h3 className="text-lg font-mono uppercase tracking-wider mb-5 text-center text-neutral-400">TERMINAL.ACCESS</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-14">
                  <button 
                    onClick={() => setInputMessage("Summarize the key points from my lecture notes")}
                    className="p-5 text-left bg-neutral-900/60 rounded-md border border-neutral-800 hover:bg-neutral-900/80 hover:border-blue-900/30 transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1 h-1 bg-blue-500 opacity-75 rounded-full"></div>
                      <h3 className="font-mono uppercase tracking-wider text-sm text-blue-400">EXTRACT.NOTES</h3>
                    </div>
                    <p className="text-xs text-neutral-500 pl-3 tracking-tight font-mono">Process primary informational content from lecture data</p>
                  </button>
                  <button 
                    onClick={() => setInputMessage("Create a study guide with practice questions")}
                    className="p-5 text-left bg-neutral-900/60 rounded-md border border-neutral-800 hover:bg-neutral-900/80 hover:border-purple-900/30 transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1 h-1 bg-purple-500 opacity-75 rounded-full"></div>
                      <h3 className="font-mono uppercase tracking-wider text-sm text-purple-400">GEN.STUDY.MODULE</h3>
                    </div>
                    <p className="text-xs text-neutral-500 pl-3 tracking-tight font-mono">Compile educational frameworks with assessment protocols</p>
                  </button>
                  <button 
                    onClick={() => setInputMessage("Generate a set of multiple choice questions with an answer key. Each question should be numbered with 4 options labeled A, B, C, D. Clearly mark the correct answer with '(Correct)' at the end. Format like this:\n\n1. Question text here?\nA) First option\nB) Second option\nC) Third option (Correct)\nD) Fourth option")}
                    className="p-5 text-left bg-neutral-900/60 rounded-md border border-neutral-800 hover:bg-neutral-900/80 hover:border-yellow-900/30 transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1 h-1 bg-yellow-500 opacity-75 rounded-full"></div>
                      <h3 className="font-mono uppercase tracking-wider text-sm text-yellow-400">TEST.MCQ.GENERATION</h3>
                    </div>
                    <p className="text-xs text-neutral-500 pl-3 tracking-tight font-mono">Create standardized testing modules with multiple choice format</p>
                  </button>
                </div>
                
                {/* Loading and Error states - Enhanced styling */}
                {isLoading && (
                  <div className="mt-8 text-center">
                    <div className="spinner mx-auto mb-3"></div>
                    <p className="text-neutral-300 text-sm font-mono">
                      {isUploading ? "PROCESSING.DOCUMENT..." : "PROCESSING.QUERY..."}
                    </p>
                  </div>
                )}
                
                {error && (
                  <div className="mt-6 bg-red-950/20 text-red-400 p-4 rounded-lg border border-red-900/50">
                    <h3 className="font-medium text-base mb-2 font-mono">SYS.ERROR</h3>
                    <p className="text-sm font-mono tracking-tight">{error}</p>
                    <Button 
                      onClick={handleReset}
                      variant="ghost"
                      className="mt-3 text-red-400 hover:text-red-300 hover:bg-red-950/30 p-0 font-mono"
                      size="sm"
                    >
                      RETRY.OPERATION
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 p-8 pb-8 mx-auto max-w-5xl">
              <WebRTCChat 
                analysis={analysis} 
                pdfContent={pdfContent}
                initialSessionId={sessionId}
              />
            </div>
          )}
        </main>
      </div>

      {/* Main landing page input box - only visible when chat is not started */}
      <div className={`fixed bottom-0 left-0 right-0 p-5 bg-black/80 border-t border-neutral-800 z-10 backdrop-blur-sm ${chatStarted ? 'hidden' : ''}`}>
        <div className="max-w-3xl mx-auto">
          <form onSubmit={handleSubmit} className="relative">
            <Input
              placeholder="ENTER.COMMAND..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              className="pr-24 pl-12 bg-neutral-900/80 border-neutral-800 focus:border-blue-900/50 rounded-md h-14 transition-all text-neutral-300 font-mono text-sm"
              disabled={isLoading}
            />
            
            {/* File upload button on left side - Enhanced with better hover states */}
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                onChange={handleFileUpload}
                ref={fileInputRef}
                accept=".pdf,.txt,.docx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/tiff"
                disabled={isLoading}
              />
              <label htmlFor="file-upload">
                <IconButton 
                  type="button" 
                  className={`text-neutral-500 hover:text-blue-400 focus:ring-1 focus:ring-blue-900/50 ${isUploading ? 'animate-pulse text-blue-400' : ''}`}
                  tabIndex={-1}
                  disabled={isLoading}
                  title="Upload document"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                </IconButton>
              </label>
            </div>
            
            {/* Voice and submit buttons on right side */}
            <div className="absolute right-4 top-1/2 transform -translate-y-1/2 flex items-center gap-3">
              <IconButton 
                type="button" 
                className="text-neutral-500 hover:text-blue-400 focus:ring-1 focus:ring-blue-900/50"
                disabled={isLoading}
                title="Voice input"
                onClick={() => {
                  if (window.webRTCChat && typeof window.webRTCChat.toggleVoiceInput === 'function') {
                    window.webRTCChat.toggleVoiceInput();
                  } else {
                    alert("Initializing voice module, please try again in a moment.");
                  }
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" x2="12" y1="19" y2="22"/>
                </svg>
              </IconButton>
              <IconButton 
                type="submit" 
                className={`${inputMessage.trim() ? 'text-blue-400 hover:text-blue-300' : 'text-neutral-500'} focus:ring-1 focus:ring-blue-900/50`}
                disabled={isLoading || !inputMessage.trim()}
                title="Send message"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13" />
                  <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
              </IconButton>
            </div>
          </form>
          
          {/* File info display under input field - Enhanced */}
          {fileInfo && !chatStarted && (
            <div className="mt-3 text-xs text-neutral-500 flex items-center font-mono">
              <svg className="inline-block mr-1" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
              <span className="tracking-tight">FILE.SELECTED: {fileInfo.name} ({fileInfo.size})</span>
            </div>
          )}
          
          <div className="text-center text-xs text-neutral-500 mt-3 font-mono tracking-tight">
            SYS.WARNING: AD ASTRA can make mistakes. Verify information before execution.
          </div>
        </div>
      </div>
    </div>
  );
}
