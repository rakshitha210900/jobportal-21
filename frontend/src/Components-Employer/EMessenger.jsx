import React, { useState, useEffect, useRef } from "react";
import "./Chatbox.css";
import { useJobs } from "../JobContext";
import api from "../api/axios";
 
export const EMessenger = () => {
  const { Alluser, activeSidebarUsers, addNotification, currentUser } = useJobs();
  const [chats, setChats] = useState([]);
  const [input, setInput] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const scrollRef = useRef(null);
 
  // Fetch conversations from backend
  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const response = await api.get('/chat/conversations/');
        setConversations(response.data);
       
        // Transform backend conversations to match your frontend format
        const transformedChats = response.data.map(conv => ({
          id: conv.id,
          isChatEnded: false,
          messages: conv.last_message ? [{
            id: conv.last_message.id,
            text: conv.last_message.content,
            sender: conv.last_message.sender.id === currentUser?.id ? 'employer' : 'jobseeker',
            time: new Date(conv.last_message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }] : []
        }));
        setChats(transformedChats);
      } catch (err) {
        console.error('Error fetching conversations:', err);
      }
    };
 
    fetchConversations();
  }, [currentUser]);
 
  // Fetch messages when a conversation is selected
  useEffect(() => {
    const fetchMessages = async () => {
      if (!selectedId) return;
     
      try {
        setLoading(true);
        const response = await api.get(`/chat/conversations/${selectedId}/messages/`);
       
        // Transform messages to your format
        const messages = response.data.map(msg => ({
          id: msg.id,
          text: msg.content,
          sender: msg.sender.id === currentUser?.id ? 'employer' : 'jobseeker',
          time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }));
 
        setChats(prev => prev.map(chat =>
          chat.id === selectedId ? { ...chat, messages } : chat
        ));
      } catch (err) {
        console.error('Error fetching messages:', err);
      } finally {
        setLoading(false);
      }
    };
 
    fetchMessages();
  }, [selectedId, currentUser]);
 
  // Mark messages as read when conversation is opened
  useEffect(() => {
    const markAsRead = async () => {
      if (!selectedId) return;
     
      try {
        await api.post(`/chat/conversations/${selectedId}/mark-read/`);
      } catch (err) {
        console.error('Error marking messages as read:', err);
      }
    };
 
    markAsRead();
  }, [selectedId]);
 
  // Auto scroll logic
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chats.find(c => c.id === selectedId)?.messages]);
 
  // FIXED: Use conversations data instead of activeSidebarUsers
  const sidebarDisplayUsers = conversations.map(conv => {
    const jobseeker = conv.participants?.find(p => p.user_type === 'jobseeker');
    const userFromAll = Alluser?.find(u => 
      u.user?.id === jobseeker?.id || u.id === jobseeker?.id
    );
    
    return {
      id: conv.id,
      full_name: userFromAll?.full_name || userFromAll?.profile?.fullName || jobseeker?.username || 'Job Seeker',
      job_title: userFromAll?.current_job_title || userFromAll?.currentDetails?.jobTitle || ''
    };
  });
 
  // FIXED: Get active user from conversation data
  const activeChat = chats.find(c => c.id === selectedId);
  const activeUser = (() => {
    const conv = conversations.find(c => c.id === selectedId);
    if (!conv) return null;
    
    const jobseeker = conv.participants?.find(p => p.user_type === 'jobseeker');
    const userFromAll = Alluser?.find(u => 
      u.user?.id === jobseeker?.id || u.id === jobseeker?.id
    );
    
    return {
      full_name: userFromAll?.full_name || userFromAll?.profile?.fullName || jobseeker?.username || 'Job Seeker',
      job_title: userFromAll?.current_job_title || userFromAll?.currentDetails?.jobTitle || ''
    };
  })();
 
  const toggleChatEnd = async () => {
    setChats(prev => prev.map(chat =>
      chat.id === selectedId ? { ...chat, isChatEnded: !chat.isChatEnded } : chat
    ));
  };
 
  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || activeChat?.isChatEnded || !selectedId) return;
 
    const conv = conversations.find(c => c.id === selectedId);
    const jobseeker = conv?.participants?.find(p => p.user_type === 'jobseeker');
    if (!jobseeker) return;
 
    try {
      const response = await api.post('/chat/messages/send/', {
        receiver_id: jobseeker.id,
        content: input
      });
 
      const newMessage = {
        id: response.data.id,
        text: response.data.content,
        sender: 'employer',
        time: new Date(response.data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
 
      setChats(prev => prev.map(chat =>
        chat.id === selectedId
          ? { ...chat, messages: [...(chat.messages || []), newMessage] }
          : chat
      ));
 
      setConversations(prev => prev.map(conv =>
        conv.id === selectedId
          ? { ...conv, last_message: response.data }
          : conv
      ));
 
      if (addNotification) {
        addNotification(`Message sent to ${activeUser?.full_name || 'User'}: ${input}`);
      }
 
      setInput("");
    } catch (err) {
      console.error('Error sending message:', err);
      alert('Failed to send message. Please try again.');
    }
  };
 
  return (
    <>
      <div className="messages-container">
        <div className="EChat-Mainsec">
          <div className="E-chat-name">
            <div className="web-sidebar">
              <div className="sidebar-header">
                <h3 style={{ color: "#007bff", textAlign: "center" }}>Active Chats</h3>
              </div>
              {sidebarDisplayUsers.length > 0 ? (
                sidebarDisplayUsers.map(user => (
                  <div
                    key={user.id}
                    className={`sidebar-item ${selectedId === user.id ? 'active' : ''}`}
                    onClick={() => setSelectedId(user.id)}
                  >
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <strong>{user.full_name}</strong>
                      <p style={{ fontSize: '11px', margin: 0 }}>{user.job_title}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ padding: '20px', color: '#888', textAlign: 'center' }}>No active chats</div>
              )}
            </div>
          </div>
 
          <div className="web-main-chat">
            {selectedId ? (
              <>
                <header className="web-chat-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{activeUser?.full_name || "User"}</strong>
                  <button
                    onClick={toggleChatEnd}
                    className={activeChat?.isChatEnded ? "E-Start-Convo-Button" : "E-End-Convo-Button"}
                  >
                    {activeChat?.isChatEnded ? "RESTART" : "END CHAT"}
                  </button>
                </header>
 
                <div className="web-chat-window" ref={scrollRef}>
                  {loading && <div style={{ textAlign: 'center', padding: '20px' }}>Loading messages...</div>}
                 
                  {activeChat?.messages?.map((m) => (
                    <div key={m.id} className="web-msg-row">
                      <div className={`web-bubble ${m.sender === 'employer' ? 'web-me' : 'web-friend'}`}>
                        {m.text}
                      </div>
                    </div>
                  ))}
                 
                  {activeChat?.isChatEnded && (
                    <div className="chat-end-label">--- Conversation Ended ---</div>
                  )}
                </div>
 
                <form className="web-input-bar" onSubmit={handleSend}>
                  <input
                    className="web-text-input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={activeChat?.isChatEnded}
                    placeholder={activeChat?.isChatEnded ? "Chat ended" : "Type a message..."}
                  />
                  <button
                    type="submit"
                    className="web-send-button"
                    disabled={activeChat?.isChatEnded || !input.trim()}
                  >
                    SEND
                  </button>
                </form>
              </>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#888', flexDirection: 'column' }}>
                <h3>Chat Section</h3>
                <p>Select a job seeker to start a conversation.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};