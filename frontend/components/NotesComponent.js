import { useState, useEffect, useRef } from "react";
import axios from "axios";

export default function NotesComponent({ documentContent }) {
  // Ensure documentContent is a string
  const safeDocContent = typeof documentContent === 'object' ? JSON.stringify(documentContent) : documentContent || '';
  
  const [notes, setNotes] = useState([]);
  const [currentNote, setCurrentNote] = useState("");
  const [lectureText, setLectureText] = useState(safeDocContent);
  const [isAutoNotesEnabled, setIsAutoNotesEnabled] = useState(false);
  const [notification, setNotification] = useState(null);
  const [hasDocument, setHasDocument] = useState(false);
  const textAreaRef = useRef(null);

  // Initialize notes from localStorage
  useEffect(() => {
    try {
      const savedNotes = localStorage.getItem('adAstraNotes');
      if (savedNotes) {
        setNotes(JSON.parse(savedNotes));
      }
    } catch (e) {
      console.error("Error loading saved notes:", e);
    }
  }, []);

  // Check if document has been uploaded
  useEffect(() => {
    if (safeDocContent && safeDocContent.length > 10) {
      setHasDocument(true);
    } else {
      setHasDocument(false);
    }
    setLectureText(safeDocContent);
  }, [safeDocContent]);

  // Listen for AI insights from WebRTCChat
  useEffect(() => {
    const handleAiInsight = (event) => {
      if (isAutoNotesEnabled) {
        const content = event.detail.content;
        generateNotesFromAI(content);
      }
    };

    window.addEventListener('aiInsight', handleAiInsight);
    return () => {
      window.removeEventListener('aiInsight', handleAiInsight);
    };
  }, [isAutoNotesEnabled]);

  // Generate notes based on AI insights
  const generateNotesFromAI = (content) => {
    if (!content || content.length < 50) return;

    try {
      // Look for key patterns in the AI response
      const hasKeyPoints = content.toLowerCase().includes('key concept') || 
                           content.toLowerCase().includes('important point') || 
                           content.toLowerCase().includes('main idea');
      
      if (!hasKeyPoints) return;

      // Extract sections for notes
      let noteContent = '';
      
      // Try to find section titles and content
      const sections = content.split(/#+\s+/g).filter(Boolean);
      if (sections.length > 1) {
        // Extract important sections
        sections.forEach(section => {
          const lines = section.trim().split('\n');
          const title = lines[0].trim();
          
          // Check if this is a key section we want to include
          const isKeySection = 
            title.toLowerCase().includes('key') || 
            title.toLowerCase().includes('concept') || 
            title.toLowerCase().includes('summary') || 
            title.toLowerCase().includes('important') ||
            title.toLowerCase().includes('conclusion');
            
          if (isKeySection) {
            noteContent += `# ${title}\n`;
            // Add a few lines from this section, but not all
            const contentLines = lines.slice(1, Math.min(lines.length, 6)).join('\n');
            noteContent += contentLines + '\n\n';
          }
        });
      } else {
        // Extract key content based on patterns
        const lines = content.split('\n');
        let inKeySection = false;
        
        for (const line of lines) {
          // Check for lines that indicate key content
          if (line.toLowerCase().includes('key concept') || 
              line.toLowerCase().includes('important point') || 
              line.toLowerCase().includes('summary') ||
              line.match(/^\d+\.\s+.+/) || // Numbered lists
              line.match(/^[*-]\s+.+/)) {  // Bullet points
            inKeySection = true;
            noteContent += line + '\n';
          } 
          // Continue adding a few lines after key content is identified
          else if (inKeySection && noteContent.split('\n').length < 10) {
            noteContent += line + '\n';
          } else {
            inKeySection = false;
          }
        }
      }
      
      // Only add if we extracted meaningful content
      if (noteContent.trim().length > 50) {
        const newNote = {
          id: Date.now(),
          content: noteContent.trim(),
          timestamp: new Date().toLocaleTimeString(),
          source: 'ai'
        };
        
        setNotes(prevNotes => {
          const updatedNotes = [...prevNotes, newNote];
          // Save to localStorage
          try {
            localStorage.setItem('adAstraNotes', JSON.stringify(updatedNotes));
          } catch (e) {
            console.error("Error saving notes:", e);
          }
          return updatedNotes;
        });
        
        showNotification("Note automatically generated from AI insights");
      }
    } catch (e) {
      console.error("Error generating notes from AI:", e);
    }
  };

  const handleAddNote = () => {
    if (!currentNote.trim()) return;
    
    const newNote = {
      id: Date.now(),
      content: currentNote,
      timestamp: new Date().toLocaleTimeString(),
      source: 'user'
    };
    
    setNotes(prevNotes => {
      const updatedNotes = [...prevNotes, newNote];
      // Save to localStorage
      try {
        localStorage.setItem('adAstraNotes', JSON.stringify(updatedNotes));
      } catch (e) {
        console.error("Error saving notes:", e);
      }
      return updatedNotes;
    });
    
    setCurrentNote('');
    showNotification("Note added");
    
    // Focus back on the textarea
    if (textAreaRef.current) {
      textAreaRef.current.focus();
    }
  };

  const handleDeleteNote = (id) => {
    setNotes(prevNotes => {
      const updatedNotes = prevNotes.filter(note => note.id !== id);
      // Save to localStorage
      try {
        localStorage.setItem('adAstraNotes', JSON.stringify(updatedNotes));
      } catch (e) {
        console.error("Error saving notes:", e);
      }
      return updatedNotes;
    });
    
    showNotification("Note deleted");
  };

  const handleToggleAutoNotes = () => {
    setIsAutoNotesEnabled(prev => !prev);
    showNotification(`Auto notes ${!isAutoNotesEnabled ? 'enabled' : 'disabled'}`);
  };

  const handleDownloadNotes = () => {
    if (notes.length === 0) return;
    
    try {
      // Format notes for download
      const notesText = notes.map(note => {
        return `${note.timestamp} ${note.source === 'ai' ? '[AI]' : '[Manual]'}\n${note.content}\n\n---\n\n`;
      }).join('');
      
      // Create download file
      const blob = new Blob([notesText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AD_ASTRA_Notes_${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showNotification("Notes downloaded");
    } catch (e) {
      console.error("Error downloading notes:", e);
      showNotification("Error downloading notes", true);
    }
  };

  const showNotification = (message, isError = false) => {
    setNotification({
      message,
      isError,
      id: Date.now()
    });
    
    // Auto-hide notification after 3 seconds
    setTimeout(() => {
      setNotification(null);
    }, 3000);
  };

  // Format note content for display
  const formatNoteContent = (content) => {
    return content.split('\n').map((line, i) => {
      // Handle headings (markdown style)
      if (line.match(/^#+ /)) {
        const level = (line.match(/^#+/) || ['#'])[0].length;
        const text = line.replace(/^#+ /, '');
        
        if (level === 1) {
          return <h3 key={i} className="font-bold text-base mt-2 first:mt-0">{text}</h3>;
        } else {
          return <h4 key={i} className="font-medium text-sm mt-2 first:mt-0">{text}</h4>;
        }
      }
      // Handle bullet points
      else if (line.match(/^\s*[*-] /)) {
        return <li key={i} className="ml-4 text-sm">{line.replace(/^\s*[*-] /, '')}</li>;
      }
      // Handle numbered lists
      else if (line.match(/^\s*\d+\.\s/)) {
        return <li key={i} className="ml-4 text-sm">{line.replace(/^\s*\d+\.\s/, '')}</li>;
      }
      // Regular paragraph
      else if (line.trim() !== '') {
        return <p key={i} className="text-sm mb-1 last:mb-0">{line}</p>;
      }
      // Empty line
      return line.trim() === '' ? <br key={i} /> : null;
    });
  };

  return (
    <div className="flex flex-col h-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800">
      {/* Header with title and controls */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
        <h2 className="text-lg font-bold tracking-tighter text-gradient animate-text-shimmer typewriter">Study Notes</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={handleToggleAutoNotes} 
            className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full bg-neutral-800 hover:bg-neutral-700 transition-colors" 
            role="button" 
            tabIndex={0}
          >
            <span className={`w-2 h-2 rounded-full ${isAutoNotesEnabled ? 'bg-green-500' : 'bg-neutral-600'}`}></span>
            <span className="text-sm text-white">Auto</span>
          </button>
          <button 
            onClick={handleDownloadNotes}
            disabled={notes.length === 0}
            className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 disabled:bg-neutral-800 disabled:hover:bg-neutral-800 transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export</span>
          </button>
        </div>
      </div>
      
      {/* Notes display area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {notes.length === 0 ? (
          <div className="text-center text-neutral-500 p-6">
            <svg className="mx-auto h-12 w-12 text-neutral-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="mt-2">Notes will appear here</p>
            <p className="text-sm mt-1">
              {hasDocument 
                ? "Notes are automatically generated from key points in the conversation" 
                : "Upload a document or ask a question to begin"
              }
            </p>
          </div>
        ) : (
          notes.map(note => (
            <div 
              key={note.id} 
              className="relative bg-neutral-800 rounded-lg p-3 hover:bg-neutral-750 transition-colors"
            >
              <div className="flex justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-neutral-400">{note.timestamp}</span>
                  <span className={`px-1.5 py-0.5 text-xs rounded ${note.source === 'ai' ? 'bg-purple-900/30 text-purple-300' : 'bg-blue-900/30 text-blue-300'}`}>
                    {note.source === 'ai' ? 'AI Generated' : 'Manual'}
                  </span>
                </div>
                <button 
                  onClick={() => handleDeleteNote(note.id)}
                  className="text-neutral-500 hover:text-neutral-300"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>
              <div className="text-neutral-200 prose prose-invert prose-sm max-w-none">
                {formatNoteContent(note.content)}
              </div>
            </div>
          ))
        )}
      </div>
      
      {/* Input area for adding notes */}
      <div className="border-t border-neutral-800 p-4">
        <div className="flex space-x-2">
          <textarea 
            ref={textAreaRef}
            placeholder="Add a new note..."
            value={currentNote}
            onChange={(e) => setCurrentNote(e.target.value)}
            className="flex-1 bg-neutral-800 rounded-lg p-2 text-white placeholder-neutral-500 border-none focus:outline-none focus:ring-1 focus:ring-white/20 resize-none h-10 min-h-[40px]"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAddNote();
              }
            }}
          />
          <button
            onClick={handleAddNote}
            disabled={!currentNote.trim()}
            className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:bg-neutral-700 transition-colors"
          >
            Add Note
          </button>
        </div>
        <p className="text-center text-xs text-neutral-500 mt-2">
          {hasDocument 
            ? "Notes are automatically generated from key points in the conversation" 
            : "Start chatting or upload a document to generate notes"
          }
        </p>
      </div>
      
      {/* Notification */}
      {notification && (
        <div className={`fixed bottom-20 right-4 px-4 py-2 rounded-lg text-sm ${notification.isError ? 'bg-red-900/80 text-red-200' : 'bg-green-900/80 text-green-200'} animate-fade-in-out`}>
          {notification.message}
        </div>
      )}
    </div>
  );
}
