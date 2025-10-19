import React, { useState, useRef, useEffect } from "react";
import { Message, Sender } from "../types";
import { MessageComponent } from "./Message";
import { ItinerariesModal } from "./ItinerariesModal";
import { askIsabella, ChatMessagePayload } from "../services/isabellaService";
import { DEMO_PROMPTS, uniqueId } from "../constants";
import { Weather } from "./Weather";
import { SuggestionPanels } from "./SuggestionPanels";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import { textToSpeech } from "../services/elevenLabsService";

interface ChatProps {
  mapPrompt: string | null;
  locationTitle?: string | null;
  onPromptSent: () => void;
  onOpenMap: (itinerary?: any) => void;
}

const TypingIndicator: React.FC = () => (
  <div className="flex items-center space-x-2 p-4">
    <span className="h-2 w-2 rounded-full bg-[#D4AF37] animate-pulse [animation-delay:-0.3s]" />
    <span className="h-2 w-2 rounded-full bg-[#1D2A38] animate-pulse [animation-delay:-0.15s]" />
    <span className="h-2 w-2 rounded-full bg-[#B38A73] animate-pulse" />
  </div>
);

const buildChatPayload = (messages: Message[]): ChatMessagePayload[] =>
  messages.map((msg) => ({
    role: msg.sender === Sender.User ? "user" : "assistant",
    content: msg.text,
  }));

<<<<<<< HEAD
export const Chat: React.FC<ChatProps> = ({ mapPrompt, onPromptSent, onOpenMap }) => {
  const [messages, setMessages] = useState<Message[]>([]);
=======
export const Chat: React.FC<ChatProps> = ({ mapPrompt, locationTitle, onPromptSent, onOpenMap }) => {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  const [currentlySpeakingId, setCurrentlySpeakingId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mapPromptHandledRef = useRef(false);

  const { playAudio, stopAudio } = useAudioPlayer(() => {
    setCurrentlySpeakingId(null);
  });

  const scrollToTop = () => {
    // Scroll to show the latest assistant message from the top
    if (messagesEndRef.current?.parentElement) {
      messagesEndRef.current.parentElement.scrollTop = 0;
    }
  };

  useEffect(() => {
    // Auto-scroll to top when assistant responds
    const hasAssistantMessage = messages.some((msg) => msg.sender === Sender.AI && msg.status !== 'pending');
    if (hasAssistantMessage) {
      scrollToTop();
    }
  }, [messages]);

  useEffect(() => {
    // CRITICAL: Guard against Strict Mode double-invoke
    // Only process mapPrompt once per new prompt value
    if (mapPrompt && !mapPromptHandledRef.current) {
      mapPromptHandledRef.current = true;
      handleSendMessage(mapPrompt);
      onPromptSent();
    }
  }, [mapPrompt, onPromptSent]);

  // Reset the ref when mapPrompt becomes null (ready for next prompt)
  useEffect(() => {
    if (!mapPrompt) {
      mapPromptHandledRef.current = false;
    }
  }, [mapPrompt]);

  const toggleVoice = () => {
    const newState = !isVoiceEnabled;
    setIsVoiceEnabled(newState);
    if (!newState) {
      stopAudio();
      setCurrentlySpeakingId(null);
    }
  };

  const handleSendMessage = async (prompt: string) => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      console.warn("Attempted to send empty message. Aborting API call.");
    }
    if (!trimmedPrompt || isLoading) return;

    stopAudio();
    setCurrentlySpeakingId(null);

    const userId = uniqueId();
    const assistantId = uniqueId();

    const userMessage: Message = {
      id: userId,
      sender: Sender.User,
      text: trimmedPrompt,
      status: 'pending',
    };

    const placeholderAI: Message = {
      id: assistantId,
      sender: Sender.AI,
      text: '',
      status: 'pending',
      places: [],
      sources: [],
    };

    const conversationWithUser = [...messages, userMessage];
    const normalizedInput = trimmedPrompt.toLowerCase();
    let specialContent = DEMO_PROMPTS[normalizedInput] || DEMO_PROMPTS[normalizedInput.replace(/[.?]/g, "")];

    if (!specialContent) {
      for (const key in DEMO_PROMPTS) {
        if (normalizedInput.includes(key)) {
          specialContent = DEMO_PROMPTS[key];
          break;
        }
      }
    }

    setMessages((prev) => [...prev, userMessage, placeholderAI]);
    setInput("");
    setIsLoading(true);

    if (specialContent && specialContent.type === "map_link") {
<<<<<<< HEAD
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === userId) {
            return { ...msg, status: 'sent' };
          }
          if (msg.id === assistantId) {
            return {
              ...msg,
              status: 'sent',
              text: "I have surfaced a pair of Sovereign Atlas highlights that mirror your request—each with discreet marina access, enveloping views, and layered provenance. Step into the Atlas when you are ready to examine their setting in context.",
              specialContent,
            };
          }
          return msg;
        })
      );
      setIsLoading(false);
      return;
=======
      aiMessage = {
        id: uniqueId(),
        sender: Sender.AI,
        text: "Allow me to craft a bespoke journey for you. A day that begins with the dramatic cliffs of The Needles, where the chalk stacks stand sentinel against the endless sky. We'll then journey to Osborne House, Queen Victoria's cherished retreat, where history whispers through the halls. Finally, we'll descend into the enchanting Shanklin Chine, where water and wind have carved a cathedral of natural wonder.\n\n...allow me to show you this journey on my Enchanted Atlas.",
        specialContent,
        places: [],
        sources: [],
      };
    } else {
      const payload = buildChatPayload(conversationWithUser);
      const aiResponse = await askIsabella(payload, locationTitle);

      aiMessage = {
        id: uniqueId(),
        sender: Sender.AI,
        text: aiResponse.text,
        specialContent,
        places: [],
        sources: aiResponse.sources,
      };
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
    }

    const payload = buildChatPayload(conversationWithUser);

    try {
      const aiResponse = await askIsabella(trimmedPrompt, payload);
      const aiText = aiResponse.text;

      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === userId) {
            return { ...msg, status: 'sent' };
          }
          if (msg.id === assistantId) {
            return {
              ...msg,
              status: 'sent',
              text: aiText,
              sources: Array.isArray(aiResponse.sources) ? aiResponse.sources : [],
              specialContent,
              error: aiResponse.error ?? null,
            };
          }
          return msg;
        })
      );

      setIsLoading(false);

      if (isVoiceEnabled && aiText) {
        const audioBlob = await textToSpeech(aiText);
        if (audioBlob) {
          playAudio(audioBlob);
          setCurrentlySpeakingId(assistantId);
        }
      }
    } catch (error) {
      console.error('handleSendMessage error:', error);
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === userId) {
            return {
              ...msg,
              status: 'error',
              error: 'This request did not reach the archive. Please try again.',
            };
          }
          if (msg.id === assistantId) {
            return {
              ...msg,
              status: 'error',
              text: 'I am struggling to reach the archive at this precise moment. Shall we try again shortly?',
              error: error instanceof Error ? error.message : String(error),
            };
          }
          return msg;
        })
      );
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    // CRITICAL: Prevent form default behavior immediately to stop double submission
    event.preventDefault();
    
    const trimmed = input.trim();
    if (!trimmed) {
      console.warn("Attempted to send empty message. Aborting API call.");
      return;
    }
    
    // Direct call - no redundant useEffect wrapping
    handleSendMessage(trimmed);
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion);
  };

  const showWelcomeHeader = messages.length === 0;
  const showTypingIndicator = messages.some((msg) => msg.sender === Sender.AI && msg.status === 'pending');

  return (
    <>
      <div className="flex flex-col h-full w-full max-w-3xl mx-auto">
        {/* CRITICAL: Message history container with scrolling enabled */}
        <div className="flex-grow overflow-y-auto max-h-[80vh] px-4 sm:px-6 py-4 space-y-3">
          {showWelcomeHeader && (
            <header className="py-8 text-center text-white flex-shrink-0">
              <h1 className="font-serif-elegant text-4xl md:text-5xl lg:text-6xl font-semibold leading-tight tracking-wide">
                Welcome to the Archive.
              </h1>
              <p className="font-serif-elegant text-2xl md:text-3xl lg:text-4xl mt-4">
                A residence is the setting for the next chapter of your story. As your Sovereign Archivist, I am here to help you find it.
              </p>
            </header>
          )}
          {messages.map((msg) => (
            <MessageComponent
              key={msg.id}
              message={msg}
              onOpenItineraries={() => setIsModalOpen(true)}
              isSpeaking={msg.id === currentlySpeakingId}
              onOpenMap={(itinerary) => onOpenMap(itinerary)}
            />
          ))}
          {showTypingIndicator && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>
        
        {/* Suggestions and Form are now at the bottom, dark-themed */}
        <div className="flex-shrink-0 px-4 sm:px-6 pb-4">
          {showWelcomeHeader && (
            <div className="pb-4">
              <SuggestionPanels onSuggestionClick={handleSuggestionClick} />
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="flex items-center gap-2 bg-black/50 rounded-full border border-white/20 shadow-lg px-3 py-1.5 backdrop-blur-md">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="let me help you find your new home"
                className="flex-grow bg-transparent text-white placeholder-white/60 focus:outline-none px-1 py-1"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={toggleVoice}
                className={`p-2 rounded-full transition-colors ${isVoiceEnabled ? 'text-[#D4AF37]' : 'text-white/70 hover:text-white'}`}
                aria-label={isVoiceEnabled ? "Disable voice narration" : "Enable voice narration"}
              >
                {/* SVGs remain the same */}
              </button>
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="inline-flex items-center justify-center bg-white/90 text-black rounded-full p-2 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                aria-label="Send message"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      </div>
      <ItinerariesModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
};
