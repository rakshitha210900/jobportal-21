import React, { useState, useEffect, useRef } from 'react';
import './JMessenger.css';
import { useJobs } from '../JobContext';
import api from '../api/axios';
 
export const JMessenger = () => {
    const { chats, setChats, isChatEnded, currentUser, addNotification } = useJobs();
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [conversation, setConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(null);
    const scrollRef = useRef(null);
 
    // Find the employer conversation (jobseeker usually has only one active chat)
    const employerChat = chats?.find(c => c.role === "employer") || { id: 1, name: "Employer", messages: [] };
 
    // Fetch the jobseeker's conversations on load
    useEffect(() => {
        const fetchConversations = async () => {
            try {
                setLoading(true);
                const response = await api.get('/chat/conversations/');
                console.log('Jobseeker conversations:', response.data);
               
                // Find the first conversation (jobseeker usually has one with employer)
                if (response.data.length > 0) {
                    const conv = response.data[0];
                    setConversation(conv);
                    setConversationId(conv.id);
                   
                    // Get the employer details
                    const employer = conv.participants?.find(p => p.user_type === 'employer');
                   
                    // Update chats context
                    setChats(prev => {
                        const existing = prev.find(c => c.role === "employer");
                        if (existing) {
                            return prev.map(c =>
                                c.role === "employer"
                                    ? { ...c,
                                        name: employer?.username || "Employer",
                                        id: conv.id,
                                        jobseeker_can_reply: conv.jobseeker_can_reply
                                      }
                                    : c
                            );
                        } else {
                            return [...prev, {
                                id: conv.id,
                                role: "employer",
                                name: employer?.username || "Employer",
                                messages: [],
                                jobseeker_can_reply: conv.jobseeker_can_reply
                            }];
                        }
                    });
                }
            } catch (err) {
                console.error('Error fetching conversations:', err);
            } finally {
                setLoading(false);
            }
        };
 
        fetchConversations();
    }, [setChats]);
 
    // Fetch messages when conversation is available
    useEffect(() => {
        const fetchMessages = async () => {
            if (!conversationId) return;
           
            try {
                setLoading(true);
                const response = await api.get(`/chat/conversations/${conversationId}/messages/`);
                console.log('Messages loaded:', response.data);
               
                // Transform messages to your format
                const transformedMessages = response.data.map(msg => ({
                    id: msg.id,
                    text: msg.content,
                    sender: msg.sender?.id === currentUser?.id ? "me" : "employer",
                    time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }));
               
                setMessages(transformedMessages);
               
                // Update chats context
                setChats(prev => prev.map(chat =>
                    chat.role === "employer"
                        ? { ...chat, messages: transformedMessages }
                        : chat
                ));
            } catch (err) {
                console.error('Error fetching messages:', err);
            } finally {
                setLoading(false);
            }
        };
 
        fetchMessages();
    }, [conversationId, currentUser, setChats]);
 
    // Mark messages as read
    useEffect(() => {
        const markAsRead = async () => {
            if (!conversationId) return;
           
            try {
                await api.post(`/chat/conversations/${conversationId}/mark-read/`);
            } catch (err) {
                console.error('Error marking messages as read:', err);
            }
        };
 
        markAsRead();
    }, [conversationId, messages]);
 
    // Auto scroll
    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages]);
 
    // Check if jobseeker can reply
    const canReply = conversation?.jobseeker_can_reply === true;
 
    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || !canReply || !conversationId) return;
 
        // Find the employer in conversation participants
        const employer = conversation?.participants?.find(p => p.user_type === 'employer');
        if (!employer) return;
 
        try {
            // Send message to backend
            const response = await api.post('/chat/messages/send/', {
                receiver_id: employer.id,
                content: input
            });
 
            const newMsg = {
                id: response.data.id,
                text: response.data.content,
                sender: "me",
                time: new Date(response.data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };
 
            // Update local state
            setMessages(prev => [...prev, newMsg]);
           
            // Update chats context
            setChats(prev => prev.map(chat =>
                chat.role === "employer"
                    ? { ...chat, messages: [...(chat.messages || []), newMsg] }
                    : chat
            ));
 
            if (addNotification) {
                addNotification(`You sent a message to Employer`);
            }
 
            setInput("");
        } catch (err) {
            console.error('Error sending message:', err);
            if (err.response?.status === 403) {
                alert('You cannot reply yet. Please wait for the employer to respond first.');
            } else {
                alert('Failed to send message. Please try again.');
            }
        }
    };
 
    // Poll for new messages
    useEffect(() => {
        const pollNewMessages = async () => {
            if (!conversationId) return;
           
            try {
                const response = await api.get(`/chat/conversations/${conversationId}/messages/`);
                const latestMessages = response.data;
               
                if (latestMessages.length > messages.length) {
                    // New messages arrived
                    const newMessages = latestMessages.slice(messages.length).map(msg => ({
                        id: msg.id,
                        text: msg.content,
                        sender: msg.sender?.id === currentUser?.id ? "me" : "employer",
                        time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }));
                   
                    setMessages(prev => [...prev, ...newMessages]);
                   
                    setChats(prev => prev.map(chat =>
                        chat.role === "employer"
                            ? { ...chat, messages: [...(chat.messages || []), ...newMessages] }
                            : chat
                    ));
                }
            } catch (err) {
                console.error('Error polling messages:', err);
            }
        };
 
        const interval = setInterval(pollNewMessages, 5000); // Poll every 5 seconds
        return () => clearInterval(interval);
    }, [conversationId, messages.length, currentUser, setChats]);
 
    // Get status message
    const getStatusMessage = () => {
        if (loading) return "Loading conversation...";
        if (!conversation) return "No active conversation with employer";
        if (!canReply) return "Waiting for employer to respond...";
        return "";
    };
 
    const statusMessage = getStatusMessage();
    const showInput = canReply && !isChatEnded && conversation;
 
    return (
        <div className="web-messenger-container">
            <div className="E-chat-name">
                <div style={{ height: "100vh" }} className="web-sidebar">
                    <div className="sidebar-header"><h2>Messages</h2></div>
                    <div className="sidebar-item active">
                        <strong>{employerChat.name}</strong>
                        {conversation && (
                            <span style={{
                                fontSize: '11px',
                                display: 'block',
                                color: canReply ? '#28a745' : '#ffc107',
                                marginTop: '4px'
                            }}>
                                {canReply ? '● You can reply' : '○ Waiting for employer'}
                            </span>
                        )}
                    </div>
                </div>
            </div>
 
            <div className="web-main-chat">
                <header className="web-chat-header">
                    <strong>{employerChat.name}</strong>
                    {conversation && (
                        <span style={{
                            fontSize: '12px',
                            marginLeft: '10px',
                            color: canReply ? '#28a745' : '#ffc107'
                        }}>
                            {canReply ? 'Online' : 'Away'}
                        </span>
                    )}
                </header>
               
                <div className="web-chat-window" ref={scrollRef}>
                    {loading && messages.length === 0 ? (
                        <p style={{ textAlign: 'center', padding: '20px' }}>Loading messages...</p>
                    ) : messages.length === 0 ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#888' }}>
                            {statusMessage || "No messages yet"}
                        </p>
                    ) : (
                        messages.map((m) => (
                            <div key={m.id} className="web-msg-row">
                                <div className={`web-bubble web-${m.sender}`}>
                                    {m.text}
                                    <div style={{ fontSize: '10px', opacity: 0.7, marginTop: '4px' }}>
                                        {m.time}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                   
                    {isChatEnded && (
                        <div style={{ textAlign: "center", padding: "10px", color: "gray", fontSize: "12px" }}>
                            --- Conversation Ended ---
                        </div>
                    )}
 
                    {!canReply && conversation && !isChatEnded && (
                        <div style={{ textAlign: "center", padding: "10px", color: "#ffc107", fontSize: "12px" }}>
                            --- You cannot reply until employer responds ---
                        </div>
                    )}
                </div>
 
                <form className="web-input-bar" onSubmit={handleSend}>
                    <input
                        className="web-text-input"
                        value={input}
                        disabled={!showInput}  
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={showInput ? "Type your reply..." : statusMessage || "Cannot send messages"}
                    />
                    <button
                        type="submit"
                        disabled={!showInput || !input.trim()}
                        className={!showInput || !input.trim() ? "web-disable-button" : "web-send-button"}
                    >
                        SEND
                    </button>
                </form>
            </div>
        </div>
    );
};           
 