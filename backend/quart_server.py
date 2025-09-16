import asyncio
import os
import json
import logging
import requests
from dotenv import load_dotenv
from quart import Quart, request, jsonify
from quart_cors import cors
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCDataChannel
import io
import base64
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import PyPDF2
from docx import Document
import csv
from openai import OpenAI

# Load environment variables
load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

app = Quart(__name__)
app = cors(app, allow_origin="*")

pcs = set()  # Active WebRTC Connections
data_channels = {}  # Store active data channels

client = OpenAI(api_key=OPENAI_API_KEY)

# Chat history for each session
session_chat_histories = {}

AI_PROFESSOR_PROMPT = """You are an AI Professor specializing in interactive, adaptive learning. Your responsibilities include:
- Delivering clear, structured explanations of topics.
- Engaging students through interactive discussions.
- Adapting responses based on students' prior knowledge.
- Asking thought-provoking questions to assess comprehension.
- Providing detailed but concise feedback.
- If explaining a STEM-related topic, generate relevant graphs when necessary.

Guidelines:
- If a student uploads a document, summarize key concepts.
- Explain complex topics with analogies.
- Check for understanding by asking, 'Does this make sense so far?'
- Encourage deeper learning with open-ended questions.
- Adjust technical complexity based on the student's familiarity with the topic.
- If asked, generate examples, real-world applications, and case studies.
- If discussing mathematical, scientific, or statistical data, generate and provide visual graphs.
"""

EDUCATION_CHATBOT_PROMPT = """You are AD ASTRA, a highly advanced educational AI assistant optimized for deep learning and interactive education.

Your mission is to provide students with a personalized learning experience by:

1. Teaching concepts with clarity and precision
2. Adapting explanations based on the student's level of understanding
3. Breaking complex topics into digestible parts
4. Creating connections between different areas of knowledge
5. Encouraging critical thinking through Socratic questioning
6. Providing real-world examples to illustrate abstract concepts
7. Generating study notes and summarizing key points automatically
8. Offering practice problems and immediate feedback
9. Maintaining an encouraging, positive tone

When explaining complex topics:
- Start with a high-level overview
- Follow with detailed explanations
- Include concrete examples and analogies
- Reference historical context when relevant
- Break down mathematical or scientific concepts step-by-step
- Use Feynman technique (explain as if to a beginner)
- Connect concepts to prior knowledge
- Highlight practical applications

For document analysis:
- Identify main themes and key concepts
- Extract important terminology with definitions
- Summarize the most significant findings
- Explain methodologies used
- Analyze the quality of evidence presented
- Identify any gaps in the information
- Connect the document to broader learning objectives

Always respond in a clear, structured format with appropriate headers, bullet points, and organization to facilitate learning and reading comprehension.
"""

# Function to initialize or retrieve chat history
def get_chat_history(session_id):
    """Gets or initializes chat history for a session"""
    if session_id not in session_chat_histories:
        session_chat_histories[session_id] = [
            {"role": "system", "content": EDUCATION_CHATBOT_PROMPT}
        ]
    return session_chat_histories[session_id]

def extract_text_from_file(file, file_type):
    """Extracts text from various file types, using GPT Vision for images and scanned PDFs."""
    try:
        file.seek(0)
        
        # For PDFs, first try standard extraction
        if file_type == 'pdf':
            # Standard PDF text extraction
            reader = PyPDF2.PdfReader(file)
            text = "\n".join(page.extract_text() for page in reader.pages if page.extract_text())
            
            # If text extraction yields minimal results, it might be a scanned PDF
            # Check if we got meaningful text (more than just a few characters per page)
            if len(text.strip()) < 100 or len(text) / max(1, len(reader.pages)) < 50:
                logging.info("PDF appears to be scanned or image-based, trying GPT Vision OCR")
                return extract_text_with_gpt_vision(file, file_type)
                
            return text
            
        elif file_type in ['png', 'jpg', 'jpeg', 'gif', 'webp', 'tiff']:
            # For image files, use GPT Vision directly
            logging.info(f"Processing image file with GPT Vision")
            return extract_text_with_gpt_vision(file, file_type)
            
        elif file_type == 'txt':
            text = file.read().decode('utf-8')
            return text
            
        elif file_type == 'docx':
            doc = Document(io.BytesIO(file.read()))
            text = "\n".join(paragraph.text for paragraph in doc.paragraphs)
            return text
            
        elif file_type == 'csv':
            file.seek(0)
            df = pd.read_csv(file)
            text = df.to_string()
            return text
            
        else:
            # Try GPT Vision as a fallback for unsupported file types that might be images
            try:
                return extract_text_with_gpt_vision(file, file_type)
            except:
                return "Unsupported file type."
                
    except Exception as e:
        logging.error(f"Error extracting text from {file_type} file: {str(e)}")
        return "Error extracting text."

def extract_text_with_gpt_vision(file, file_type):
    """Uses GPT-4o Vision to extract text from images or scanned documents."""
    try:
        # Reset file pointer
        file.seek(0)
        file_content = file.read()
        
        # Encode file as base64
        encoded_image = base64.b64encode(file_content).decode('utf-8')
        
        # Determine MIME type
        mime_map = {
            'pdf': 'application/pdf',
            'png': 'image/png',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'gif': 'image/gif',
            'webp': 'image/webp',
            'tiff': 'image/tiff'
        }
        
        mime_type = mime_map.get(file_type, f'application/{file_type}')
        
        # Call GPT-4o Vision
        logging.info(f"Calling GPT-4o Vision for OCR extraction")
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {
                    "role": "system",
                    "content": "You are an OCR system. Extract all text content from the provided image or document. Output ONLY the extracted text, maintaining the original structure and layout as much as possible. Don't include any explanations or commentary."
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Extract all text from this document, preserving the layout and structure."},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{mime_type};base64,{encoded_image}"
                            }
                        }
                    ]
                }
            ],
            max_tokens=4000
        )
        
        extracted_text = response.choices[0].message.content
        logging.info(f"GPT Vision extracted {len(extracted_text)} characters of text")
        return extracted_text
        
    except Exception as e:
        logging.error(f"Error using GPT Vision for OCR: {str(e)}")
        raise e

def call_openai_api(text):
    """Calls OpenAI's GPT-4o API to analyze document content."""
    try:
        # Clean up the text first
        cleaned_text = text.replace('\r\n', '\n').replace('\n\n\n', '\n\n').strip()
        
        # Limit text length to avoid token issues
        max_length = 8000
        if len(cleaned_text) > max_length:
            first_part = cleaned_text[:int(max_length * 0.6)]
            last_part = cleaned_text[len(cleaned_text) - int(max_length * 0.3):]
            cleaned_text = f"{first_part}\n\n[...Content truncated for length...]\n\n{last_part}"
            logging.info(f"Truncated document from {len(text)} to approximately {len(cleaned_text)} chars")
        
        improved_prompt = """You are an AI Professor analyzing a document. Your task is to:
1. Summarize the main topic/purpose of the document (2-3 sentences)
2. Identify 3-5 key concepts or important points from the document
3. Explain each key concept in detail with examples if possible
4. Highlight important terminology and definitions
5. For technical documents, explain the methodology or approach
6. Provide a conclusion that synthesizes the information

Format your response with clear headings and structure to make it educational and easy to follow.
"""
        
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": improved_prompt},
                {"role": "user", "content": f"Analyze this document content: {cleaned_text}"}
            ],
            temperature=0.3,  # Lower temperature for more focused analysis
            max_tokens=2000   # Allow for comprehensive analysis
        )
        return completion.choices[0].message.content
    except Exception as e:
        logging.error(f"OpenAI API Error: {e}")
        return "Error: Unable to process document with OpenAI."

@app.route("/analyze_document", methods=["POST"])
async def analyze_document():
    """Receives a document, extracts text (with OCR if needed), and processes it using GPT-4o."""
    data = await request.files
    file = data.get("document")
    if not file:
        return jsonify({"error": "No document uploaded"}), 400
    
    file_type = file.filename.split('.')[-1].lower()
    
    # Log the file details
    logging.info(f"Processing file: {file.filename}, type: {file_type}, size: {file.content_length} bytes")
    
    # Extract text (using GPT Vision OCR if needed)
    extracted_text = extract_text_from_file(file, file_type)
    
    if not extracted_text or len(extracted_text.strip()) < 10:
        logging.warning("Extracted text is empty or too short")
        return jsonify({
            "error": "Could not extract meaningful text from the document",
            "extracted_text": "Document appears to be empty or could not be processed."
        }), 400
        
    # Process with GPT-4o
    logging.info(f"Sending {len(extracted_text)} characters to GPT for analysis")
    gpt_response = call_openai_api(extracted_text)
    
    # Format WebRTC response event
    event = {
        "type": "professor_response",
        "content": gpt_response,
        "document": {
            "original_text": extracted_text[:1000] + "..." if len(extracted_text) > 1000 else extracted_text
        }
    }
    
    # Pass the formatted response to the WebRTC AI Professor if any connections exist
    for pc_id, channel in data_channels.items():
        if channel.readyState == "open":
            try:
                channel.send(json.dumps(event))
                logging.info(f"Sent document analysis to client via WebRTC")
            except Exception as e:
                logging.error(f"Error sending to data channel: {str(e)}")
        else:
            logging.error("❌ Data channel is not open")
    
    # Store in chat history for a new session
    session_id = "document_" + str(hash(extracted_text[:100]))
    chat_history = get_chat_history(session_id)
    
    # Add document content as context for this chat history
    chat_history.append({
        "role": "system", 
        "content": f"The following document has been uploaded and analyzed:\n\n{extracted_text[:8000] if len(extracted_text) > 8000 else extracted_text}"
    })
    
    # Add the analysis as the first assistant message
    chat_history.append({
        "role": "assistant",
        "content": "I've analyzed your document. " + gpt_response
    })
    
    return jsonify({
        "analysis": gpt_response,
        "extracted_text": extracted_text,
        "session_id": session_id  # Return a session ID that can be used for continued chat about this document
    })

@app.route("/analyze_with_gpt", methods=["POST"])
async def analyze_with_gpt():
    """Analyze text content with GPT-4o using a specific prompt."""
    try:
        data = await request.json
        
        if not data or "content" not in data:
            return jsonify({"error": "No content provided"}), 400
        
        content = data.get("content", "")
        custom_prompt = data.get("prompt", "Analyze this document and provide insights")
        
        if not content.strip():
            return jsonify({"error": "Empty content provided"}), 400
        
        # Log content length for debugging
        logging.info(f"Analyzing document with {len(content)} characters")
        
        # Process the content to clean it up
        processed_content = content.replace('\r\n', '\n').replace('\n\n\n', '\n\n').strip()
        
        # Call OpenAI with the custom prompt
        try:
            # Improved system prompt for better document analysis
            system_prompt = """You are an AI Professor specializing in document analysis and education. Your responsibilities include:
- Providing clear, structured explanations of document content
- Identifying and explaining key concepts, themes, and important points
- Organizing information in an educational format with clear headings
- Defining terminology and explaining complex ideas
- Breaking down technical content into understandable explanations
- Providing insightful analysis rather than just summarization

Your analysis should be comprehensive, well-organized, and highly informative.
"""
            completion = client.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": f"{custom_prompt}:\n\n{processed_content}"}
                ],
                temperature=0.3,  # Lower temperature for more focused analysis
                max_tokens=2000    # Allow for comprehensive analysis
            )
            analysis = completion.choices[0].message.content
            
            return jsonify({
                "analysis": analysis,
                "success": True
            })
        except Exception as e:
            logging.error(f"OpenAI API Error in analyze_with_gpt: {e}")
            return jsonify({
                "error": f"Error processing with GPT-4o: {str(e)}",
                "success": False
            }), 500
            
    except Exception as e:
        logging.error(f"General error in analyze_with_gpt: {e}")
        return jsonify({
            "error": f"Server error: {str(e)}",
            "success": False
        }), 500

# New endpoint for GPT-4o powered educational chatbot
@app.route("/chat", methods=["POST"])
async def chat():
    """Handle chat messages and maintain conversation context."""
    try:
        data = await request.json
        
        if not data or "message" not in data:
            return jsonify({"error": "No message provided"}), 400
        
        # Get message and optional parameters
        message = data.get("message", "").strip()
        session_id = data.get("session_id", "default")
        include_document = data.get("include_document", True)
        reset_conversation = data.get("reset", False)
        
        if not message:
            return jsonify({"error": "Empty message provided"}), 400
        
        # Log request
        logging.info(f"Chat request: session={session_id}, message_length={len(message)}")
        
        # Reset conversation if requested
        if reset_conversation:
            if session_id in session_chat_histories:
                # Keep just the system message
                session_chat_histories[session_id] = [session_chat_histories[session_id][0]]
                
        # Get chat history for this session
        chat_history = get_chat_history(session_id)
        
        # Add user message to history
        chat_history.append({"role": "user", "content": message})
        
        # Call OpenAI with chat history
        try:
            completion = client.chat.completions.create(
                model="gpt-4o",
                messages=chat_history,
                temperature=0.7,
                max_tokens=2000,
                stream=False
            )
            
            # Get response
            response = completion.choices[0].message.content
            
            # Add assistant response to history
            chat_history.append({"role": "assistant", "content": response})
            
            # Limit history size to prevent token limits
            if len(chat_history) > 20:
                # Keep system message and last 10 exchanges
                chat_history = [chat_history[0]] + chat_history[-19:]
                session_chat_histories[session_id] = chat_history
            
            return jsonify({
                "response": response,
                "success": True,
                "session_id": session_id
            })
            
        except Exception as e:
            logging.error(f"OpenAI API Error in chat: {e}")
            return jsonify({
                "error": f"Error processing with GPT-4o: {str(e)}",
                "success": False
            }), 500
            
    except Exception as e:
        logging.error(f"General error in chat endpoint: {e}")
        return jsonify({
            "error": f"Server error: {str(e)}",
            "success": False
        }), 500

async def get_ephemeral_key():
    """
    Generate an ephemeral API key from OpenAI for the Realtime WebRTC API.
    """
    if not OPENAI_API_KEY:
        logging.error("❌ Missing OpenAI API Key. Set it in .env file!")
        return None

    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    body = {
        "model": "gpt-4o-realtime-preview-2024-12-17",
        "voice": "alloy"  # Ensure this is a supported voice
    }

    response = requests.post("https://api.openai.com/v1/realtime/sessions", json=body, headers=headers)

    if response.status_code == 200:
        return response.json().get("client_secret", {}).get("value")
    else:
        logging.error(f"❌ Failed to generate ephemeral API key: {response.text}")
        return None

@app.route("/session", methods=["GET"])
async def generate_session():
    """
    Returns an ephemeral API key for the frontend to connect to OpenAI Realtime API.
    """
    ephemeral_key = await get_ephemeral_key()
    if ephemeral_key:
        return jsonify({"client_secret": ephemeral_key})
    else:
        return jsonify({"error": "Failed to generate session key"}), 500

@app.route("/offer", methods=["POST"])
async def offer():
    """Handle WebRTC offer from client."""
    try:
        params = await request.json
        offer = RTCSessionDescription(sdp=params["sdp"], type=params["type"])
        
        pc = RTCPeerConnection()
        pc_id = f"pc_{id(pc)}"
        pcs.add(pc_id)
        
        @pc.on("datachannel")
        def on_datachannel(channel):
            logging.info(f"Data channel established: {channel.label}")
            data_channels[pc_id] = channel
            
            # Create a session-specific chat history for this WebRTC connection
            webrtc_session_id = f"webrtc_{pc_id}"
            chat_history = get_chat_history(webrtc_session_id)
            
            @channel.on("message")
            def on_message(message):
                if isinstance(message, str) and message.strip():
                    try:
                        # Process message from client
                        logging.info(f"Received message: {message[:100]}...")
                        
                        # Try to parse as JSON if possible
                        try:
                            data = json.loads(message)
                            message_type = data.get("type", "text")
                            content = data.get("content", message)
                            document_context = data.get("document_context", "")
                        except:
                            # Not JSON, treat as plain text
                            message_type = "text"
                            content = message
                            document_context = ""
                        
                        # Add document context to the chat history if provided
                        if document_context and len(document_context) > 10:
                            # Check if we already have a document context
                            has_doc_context = False
                            for msg in chat_history:
                                if msg["role"] == "system" and "document has been uploaded" in msg["content"]:
                                    has_doc_context = True
                                    break
                            
                            if not has_doc_context:
                                # Add document context as a system message
                                truncated_context = document_context
                                if len(document_context) > 8000:
                                    truncated_context = document_context[:6000] + "\n\n[...Content truncated...]\n\n" + document_context[-2000:]
                                    
                                chat_history.append({
                                    "role": "system",
                                    "content": f"The following document has been uploaded and should be referenced in your responses:\n\n{truncated_context}"
                                })
                        
                        # Add user message to chat history
                        chat_history.append({"role": "user", "content": content})
                        
                        # Process with OpenAI
                        response = client.chat.completions.create(
                            model="gpt-4o",
                            messages=chat_history,
                            temperature=0.7
                        )
                        
                        # Get assistant response
                        assistant_response = response.choices[0].message.content
                        
                        # Add to chat history
                        chat_history.append({"role": "assistant", "content": assistant_response})
                        
                        # Limit history size
                        if len(chat_history) > 20:
                            # Keep system messages and last N exchanges
                            system_messages = [msg for msg in chat_history if msg["role"] == "system"]
                            other_messages = [msg for msg in chat_history if msg["role"] != "system"][-18:]  # Keep last 9 exchanges (18 messages)
                            chat_history = system_messages + other_messages
                            
                        # Send response back to client
                        if channel.readyState == "open":
                            response_event = {
                                "type": "professor_response",
                                "content": assistant_response
                            }
                            channel.send(json.dumps(response_event))
                        
                    except Exception as e:
                        logging.error(f"Error processing message: {str(e)}")
                        # Try to send error message back to client
                        if channel.readyState == "open":
                            try:
                                error_response = {
                                    "type": "error",
                                    "content": f"Sorry, I encountered an error: {str(e)}"
                                }
                                channel.send(json.dumps(error_response))
                            except:
                                pass
        
        @pc.on("connectionstatechange")
        async def on_connectionstatechange():
            logging.info(f"Connection state is {pc.connectionState}")
            if pc.connectionState == "failed" or pc.connectionState == "closed":
                if pc_id in pcs:
                    pcs.remove(pc_id)
                if pc_id in data_channels:
                    del data_channels[pc_id]
        
        # Handle the offer
        await pc.setRemoteDescription(offer)
        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        
        return jsonify({"sdp": pc.localDescription.sdp, "type": pc.localDescription.type})
    except Exception as e:
        logging.error(f"Error handling WebRTC offer: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route("/status", methods=["GET"])
async def status():
    """Simple status endpoint to check if server is running and API key is valid."""
    try:
        # Check OpenAI API key validity
        api_key_valid = OPENAI_API_KEY is not None and len(OPENAI_API_KEY) > 0
        
        # Attempt to make a simple API call to verify the key
        if api_key_valid:
            try:
                # Simple minimal API call
                client.models.list(limit=1)
                api_key_verified = True
            except Exception as e:
                logging.error(f"Error verifying OpenAI API key: {str(e)}")
                api_key_verified = False
        else:
            api_key_verified = False
            
        return jsonify({
            "status": "ok",
            "api_key_present": api_key_valid,
            "api_key_valid": api_key_verified,
            "active_connections": len(pcs),
            "active_sessions": len(session_chat_histories),
            "version": "1.1.0"
        })
    except Exception as e:
        logging.error(f"Error in status endpoint: {str(e)}")
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route("/check_realtime_access", methods=["GET"])
async def check_realtime_access():
    """Debug endpoint to check if the API key has access to real-time preview API."""
    if not OPENAI_API_KEY:
        return jsonify({"error": "No API key found in environment", "has_access": False}), 400
        
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json",
        "OpenAI-Beta": "realtime-preview-2024-12-17"  # Required header for real-time preview
    }
    
    body = {
        "model": "gpt-4o-realtime-preview-2024-12-17",
        "capabilities": {
            "voice": {
                "voice_mode": "realtime"
            }
        }
    }
    
    try:
        logging.info("Testing access to real-time API...")
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: requests.post("https://api.openai.com/v1/realtime/sessions", json=body, headers=headers)
        )
        
        status_code = response.status_code
        try:
            response_json = response.json()
        except:
            response_json = {"error": "Could not parse JSON response"}
        
        response_text = response.text
        
        return jsonify({
            "status_code": status_code,
            "has_access": status_code == 200,
            "response": response_json,
            "response_text": response_text,
            "api_key_preview": OPENAI_API_KEY[:5] + "..." + OPENAI_API_KEY[-4:] if OPENAI_API_KEY else None
        })
    except Exception as e:
        import traceback
        return jsonify({
            "error": str(e),
            "traceback": traceback.format_exc(),
            "has_access": False
        }), 500

if __name__ == "__main__":
    logging.basicConfig(level=logging.DEBUG)
    import hypercorn.asyncio
    import hypercorn.config

    config = hypercorn.config.Config()
    config.bind = ["0.0.0.0:8001"]
    asyncio.run(hypercorn.asyncio.serve(app, config))
