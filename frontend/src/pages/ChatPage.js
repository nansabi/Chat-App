import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Box,
  Text,
  VStack,
  HStack,
  Input,
  Button,
  Tag,
  TagLabel,
  IconButton,
  useColorMode,
  useColorModeValue,
  Avatar,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Divider,
  Checkbox,
  CheckboxGroup,
  Stack,
  useToast,
} from "@chakra-ui/react";
import { FaSun, FaMoon, FaEdit, FaTrash, FaUsers, FaSearch, FaShare, FaVideo } from "react-icons/fa";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import EmojiPicker from "emoji-picker-react";
import ReactMarkdown from "react-markdown";
import io from "socket.io-client";
import Peer from "simple-peer";

import chatBgDefault from "../assets/img-bg.mp4";
import ScrollableChat from "../components/ScrollableChat";
import ReactionPicker from "../components/ReactionPicker";


const ENDPOINT = "http://localhost:5000"; // old


let socket, selectedChatCompare;
const MessageBubble = ({ msg, user, onReact, getOtherUserId }) => {
  const message = msg || {};
  const reactions = Array.isArray(message.reactions) ? message.reactions : [];
  const [showReactions, setShowReactions] = useState(false);
  const pressTimer = useRef(null);

  // Handle long press for mobile
  const handleTouchStart = () => {
    pressTimer.current = setTimeout(() => setShowReactions(true), 500);
  };
  const handleTouchEnd = () => clearTimeout(pressTimer.current);

  // Handle right-click for desktop
  const handleContextMenu = (e) => {
    e.preventDefault();
    setShowReactions(true);
  };

  const handleReactionClick = (emoji) => {
    setShowReactions(false);
    if (onReact) onReact(message._id, emoji);
  };

  const hasReacted = (r) => r.users.includes(user._id);

  return (
    <Box
      bg={message.sender?._id === user?._id ? "yellow.100" : "gray.200"}
      p={3}
      borderRadius="2xl"
      position="relative"
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      maxW="80%"
      alignSelf={message.sender?._id === user?._id ? "flex-end" : "flex-start"}
    >
      {/* Message content */}
      <ReactMarkdown>{message.content || ""}</ReactMarkdown>

      {/* Read Receipts */}
      {message.sender?._id === user._id && getOtherUserId && (
        <Text
          fontSize="12px"
          position="absolute"
          bottom={2}
          right={3}
          color={message.readBy?.includes(getOtherUserId()) ? "#041b26ff" : "gray.500"}
        >
          ✔✔
        </Text>
      )}

      {/* Reaction Picker */}
      {showReactions && (
        <Box
          position="absolute"
          top={-10}
          left="50%"
          transform="translateX(-50%)"
          bg="white"
          p={1}
          borderRadius="md"
          boxShadow="md"
          zIndex={10}
        >
          <HStack spacing={2}>
            {["👍", "❤️", "😂", "😮", "😢"].map((emoji) => (
              <Text
                key={emoji}
                fontSize="lg"
                cursor="pointer"
                onClick={() => handleReactionClick(emoji)}
              >
                {emoji}
              </Text>
            ))}
          </HStack>
        </Box>
      )}

      {/* Display Reactions */}
      {reactions.length > 0 && (
        <HStack spacing={1} mt={1} wrap="wrap">
          {reactions.map((r, idx) => {
            const reacted = r.users.includes(user._id);
            return (
              <Text
                key={idx}
                fontSize="sm"
                cursor="pointer"
                onClick={() => handleReactionClick(r.emoji)} // clicking again removes
                bg={reacted ? "yellow.300" : "gray.300"}
                px={1}
                borderRadius="md"
              >
                {r.emoji} {r.users.length > 1 ? r.users.length : ""}
                {reacted && " ❌"} {/* show delete hint */}
              </Text>
            );
          })}
        </HStack>
      )}
    </Box>
  );
};

const ChatPage = () => {
  const [user, setUser] = useState(null);
  const [chats, setChats] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);
  const [profilePic, setProfilePic] = useState(
    localStorage.getItem("profilePicBase64") || null
  );
  const [groupName, setGroupName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [chatSearch, setChatSearch] = useState("");
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [localStream, setLocalStream] = useState(null);
  const [callInProgress, setCallInProgress] = useState(false);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [videoCallUser, setVideoCallUser] = useState(null);

  const { colorMode, toggleColorMode } = useColorMode();
  const messagesEndRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const selectedChatRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const [isVideoCallOpen, setIsVideoCallOpen] = useState(false);
  // For incoming call modal
  const [incomingCall, setIncomingCall] = useState(null); // { from, signal }
  const [callAccepted, setCallAccepted] = useState(false);

  // Optional: store the current peer connection
  const [peerInstance, setPeerInstance] = useState(null);



  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isGroupOpen, onOpen: onGroupOpen, onClose: onGroupClose } = useDisclosure();
  const { isOpen: isForwardModalOpen, onOpen: onForwardOpen, onClose: onForwardClose } = useDisclosure();

  const glassBg = useColorModeValue("rgba(255, 255, 200, 0.2)", "rgba(30, 30, 30, 0.6)");
  const chatItemHover = useColorModeValue("yellow.100", "yellow.800");
  const headerTextColor = useColorModeValue("yellow.900", "yellow.50");
  const incomingMsgBg = useColorModeValue("yellow.50", "yellow.700");
  const replyBg = useColorModeValue("yellow.100", "yellow.800");
  const inputBg = useColorModeValue("rgba(255,255,224,0.9)", "rgba(255,255,200,0.1)");

  // -------------------- HANDLE REACTIONS --------------------
const handleReact = async (messageId, emoji) => {
  if (!emoji) return;

  try {
    const token = user.token;

    // Find the message
    const message = messages.find((msg) => msg._id === messageId);

    // Find the reaction group for this emoji
    const reactionGroup = message.reactions?.find((r) => r.emoji === emoji);

    // Does this user already exist in the emoji's users array?
    const hasReacted = reactionGroup?.users?.includes(user._id);

    // Send toggle request to backend
    const res = await fetch(
      `http://localhost:5000/api/message/${messageId}/reaction`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          emoji,
          remove: hasReacted, // 🔑 true = remove, false = add
        }),
      }
    );

    if (!res.ok) {
      return console.error("Server error while reacting:", res.statusText);
    }

    const updatedMessage = await res.json();

    // Optimistically update state immediately (so toggle is instant)
    setMessages((prev) =>
      prev.map((msg) => (msg._id === messageId ? updatedMessage : msg))
    );

    // The socket "reaction updated" will keep everyone else in sync
    socket.emit("reaction updated", updatedMessage);
  } catch (err) {
    console.error("Failed to react to message:", err);
  }
};



  const markAsRead = async (messageId) => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data: updatedMessage } = await axios.put(
        `${ENDPOINT}/api/message/${messageId}/read`,
        {},
        config
      );

      // Update local messages state
      setMessages((prev) =>
        prev.map((msg) => (msg._id === messageId ? updatedMessage : msg))
      );

      // Emit socket event for real-time sync
      socket.emit("message read", {
        messageId,
        chatId: selectedChat._id,
        userId: user._id,
      });
    } catch (err) {
      console.error("Mark as read error:", err);
    }
  };

  // -------------------- HANDLERS --------------------




  const handleProfileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Data = reader.result;
      setProfilePic(base64Data);
      localStorage.setItem("profilePicBase64", base64Data);
    };
    reader.readAsDataURL(file);
  };

const handleCreateGroup = async () => {
  if (!groupName || selectedUsers.length === 0) {
    toast({
      title: "Group name & users required",
      status: "warning",
      duration: 3000,
    });
    return;
  }

  // Make sure every user has a valid _id
  const userIds = selectedUsers
    .map((u) => u._id)
    .filter((id) => id); // remove undefined/null

  if (userIds.length < 2) {
    toast({
      title: "At least 2 users required to create a group",
      status: "warning",
      duration: 3000,
    });
    return;
  }

  try {
    const config = {
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
    };

    const body = { name: groupName, users: userIds };

    const { data } = await axios.post(`${ENDPOINT}/api/chat/group`, body, config);
    setChats([...chats, data]);
    onGroupClose();
    toast({
      title: "Group created!",
      status: "success",
      duration: 3000,
    });
  } catch (err) {
    console.error("Create group error: ", err.response?.data || err.message);
    toast({
      title: "Failed to create group",
      description: err.response?.data?.message || err.message,
      status: "error",
      duration: 3000,
    });
  }
};


  const handleForwardMessage = async (message, forwardChatId) => {
    if (!forwardChatId) return;
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const body = { content: message.content, chatId: forwardChatId };
      const { data } = await axios.post(`${ENDPOINT}/api/message`, body, config);
      socket.emit("new message", data);
      toast({ title: "Message forwarded!", status: "success", duration: 2000 });
      onForwardClose();
    } catch (err) {
      console.error("Forward message error", err);
      toast({ title: "Failed to forward message", status: "error", duration: 2000 });
    }
  };


  const handleMediaUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // create blob URL safely if you just need preview
    const mediaUrl = URL.createObjectURL(file);
    console.log("Preview URL:", mediaUrl);

    // Revoke later when component unmounts
    return () => URL.revokeObjectURL(mediaUrl);

    // TODO: send 'file' to server (Cloudinary or your backend)
  };

  // -------------------- SOCKET.IO --------------------


  useEffect(() => {
    if (!socket) return;

    const onReactionUpdated = (updatedMessage) => {
      setMessages((prev) =>
        prev.map((msg) => (msg._id === updatedMessage._id ? updatedMessage : msg))
      );
    };

    socket.off("reaction updated").on("reaction updated", onReactionUpdated);

    return () => socket.off("reaction updated", onReactionUpdated);
  }, [socket]);

  useEffect(() => {
    if (selectedChat && messages.length > 0) {
      messages.forEach((msg) => {
        if (!msg.readBy?.includes(user._id)) {
          markAsRead(msg._id);
        }
      });
    }
  }, [selectedChat, messages]);

  useEffect(() => {
    if (!socket) return;

    socket.on("message read", ({ messageId, userId }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId
            ? { ...msg, readBy: [...new Set([...(msg.readBy || []), userId])] }
            : msg
        )
      );
    });

    return () => socket.off("message read");
  }, [socket]);


  useEffect(() => {
    if (selectedChat && messages.length > 0) {
      messages.forEach((msg) => {
        if (!msg.readBy?.includes(user._id)) {
          markAsRead(msg._id);
        }
      });
    }
  }, [selectedChat, messages]);

  useEffect(() => {
    const userInfo = JSON.parse(localStorage.getItem("userInfo"));
    if (!userInfo) {
      navigate("/");
      return;
    }
    setUser(userInfo);

    if (!socket) {
      socket = io(ENDPOINT, { transports: ["websocket"] });
      socket.emit("setup", userInfo);
      socket.on("connected", () => console.log("⚡ Socket connected"));
    }

    const onMessageReceived = (newMessageReceived) => {
      const currentChat = selectedChatRef.current;
      const isSameChat = currentChat && currentChat._id === newMessageReceived.chat._id;

      if (!isSameChat) {
        toast({
          title: `New message from ${newMessageReceived.sender?.name || "Unknown"}`,
          description: newMessageReceived.content || "New message",
          status: "info",
          duration: 4000,
          isClosable: true,
          position: "top-right",
        });
        if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
          new Notification(`📩 ${newMessageReceived.sender?.name || "New message"}`, {
            body: newMessageReceived.content || "New message",
            icon: newMessageReceived.sender?.pic || "/favicon.ico",
          });
        }

        setNotifications((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          const exists = safePrev.some((n) => n._id === newMessageReceived._id);
          if (exists) return safePrev;
          setUnreadCount((c) => c + 1);
          return [{ ...newMessageReceived, chatId: newMessageReceived.chat?._id || newMessageReceived.chatId, isRead: false }, ...safePrev];
        });
      } else {
        setMessages((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          const exists = safePrev.some((m) => m._id === newMessageReceived._id);
          if (exists) return safePrev;
          return [...safePrev, newMessageReceived];
        });

        markChatAsSeen(newMessageReceived.chat._id);


        setNotifications((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          return safePrev.map((n) => (n._id === newMessageReceived._id ? { ...n, isRead: true } : n));
        });
      }
    };

    socket.off("message received").on("message received", onMessageReceived);

    return () => {
      socket.off("message received", onMessageReceived);
    };
  }, [navigate, toast]);

  // Other effects (fetch chats, messages, scroll, notification permission) remain the same
  // -------------------- FETCH NOTIFICATIONS --------------------
  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      try {
        const config = { headers: { Authorization: `Bearer ${user.token}` } };
        const { data } = await axios.get(`${ENDPOINT}/api/notification`, config);
        const list = Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : data.notifications || [];
        const normalized = list.map((n) => ({ ...n, chatId: n.chat?._id || n.chatId || (n.message?.chat?._id) }));
        setNotifications(normalized);
        setUnreadCount(normalized.filter((n) => !n.isRead).length);
      } catch (err) {
        console.error("Failed to fetch notifications", err);
      }
    };

    fetchNotifications();
  }, [user]);

  // -------------------- SCROLL TO BOTTOM --------------------
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // -------------------- ASK NOTIFICATION PERMISSION --------------------
  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "granted") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (selectedChat?._id) {
      markChatAsSeen(selectedChat._id);
    }
  }, [selectedChat]);



  useEffect(() => {
    if (!socket) return;

    const onChatSeenUpdate = ({ chatId, userId }) => {
      if (chatId === selectedChat?._id) {
        setMessages(prev =>
          prev.map(msg =>
            msg.sender._id !== userId ? { ...msg, deliveryStatus: "seen" } : msg
          )
        );
      }
    };

    socket.off("chat seen update").on("chat seen update", onChatSeenUpdate);

    return () => {
      socket.off("chat seen update", onChatSeenUpdate);
    };
  }, [selectedChat, user]);

  // -------------------- FETCH CHATS & USERS --------------------
  useEffect(() => {
    if (!user) return;

    const fetchChats = async () => {
      try {
        const config = { headers: { Authorization: `Bearer ${user.token}` } };
        const { data } = await axios.get(`${ENDPOINT}/api/chat`, config);
        setChats(data);
      } catch {
        alert("Failed to load chats");
      }
    };

    const fetchUsers = async () => {
      try {
        const config = { headers: { Authorization: `Bearer ${user.token}` } };
        const { data } = await axios.get(`${ENDPOINT}/api/user`, config);
        setUsers(data.filter((u) => u._id !== user._id));
      } catch {
        alert("Failed to load users");
      }
    };

    fetchChats();
    fetchUsers();
  }, [user]);

  // -------------------- FETCH MESSAGES --------------------
  useEffect(() => {
    if (!selectedChat || !user) return;
    selectedChatCompare = selectedChat;

    const fetchMessages = async () => {
      try {
        const config = { headers: { Authorization: `Bearer ${user.token}` } };
        const { data } = await axios.get(`${ENDPOINT}/api/message/${selectedChat._id}`, config);
        setMessages(data);
      } catch {
        alert("Failed to load messages");
      }
    };

    fetchMessages();
  }, [selectedChat, user]);

  const getChatName = useCallback(
    (chat) => {
      if (!chat) return "";
      if (chat.isGroupChat) return chat.chatName;
      const otherUser = chat.users.find((u) => u._id !== user._id);
      return otherUser?.name || "Unknown Chat";
    },
    [user]
  );

  const handleSendMessage = async () => {
    if (!newMessage.trim() && !editingMessage) return;
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const body = { content: newMessage, chatId: selectedChat._id, replyTo: replyingTo?._id || null };
      if (editingMessage) body.editingMessageId = editingMessage._id;
      const { data } = await axios.post(`${ENDPOINT}/api/message`, body, config);

      if (editingMessage) {
        setMessages(messages.map((m) => (m._id === editingMessage._id ? data : m)));
        setEditingMessage(null);
      } else {
        setMessages([...messages, data]);
        socket.emit("new message", data);
      }

      setNewMessage("");
      setReplyingTo(null);
    } catch {
      alert("Failed to send message");
    }
  };

  const markChatAsSeen = async (chatId) => {
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      await axios.put(
        `${ENDPOINT}/api/chat/${chatId}/seen`,
        {}, // no body needed
        config
      );

      // Update local state: mark all incoming messages as seen
      setMessages(prev =>
        prev.map(msg =>
          msg.sender._id !== user._id ? { ...msg, deliveryStatus: "seen" } : msg
        )
      );

      // Emit socket event for real-time sync
      socket.emit("chat seen", { chatId, userId: user._id });
    } catch (err) {
      console.error("Mark chat as seen error:", err);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm("Delete this message?")) return;
    try {
      const config = { headers: { Authorization: `Bearer ${user.token}` } };
      const { data: deletedMessage } = await axios.delete(`${ENDPOINT}/api/message/${messageId}`, config);
      setMessages((prev) => prev.filter((m) => m._id !== deletedMessage._id));
      if (socket) socket.emit("delete message", { messageId: deletedMessage._id, chatId: selectedChat._id });
    } catch (err) {
      console.error("Delete error:", err);
      alert("Failed to delete message");
    }
  };

  // -------------------- EMOJI PICKER CLICK OUTSIDE --------------------
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };
    if (showEmojiPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showEmojiPicker]);


  // -------------------- VIDEO CALL --------------------
  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setLocalStream(stream);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } catch (err) {
      console.error("Error accessing camera/mic:", err);
    }
  };

  const callUser = (userIdToCall) => {
    if (!localStream) {
      toast({ title: "Start your camera first!", status: "warning", duration: 3000 });
      return;
    }

    const peer = new Peer({ initiator: true, trickle: false, stream: localStream });

    peer.on("signal", (data) => {
      socket.emit("callUser", { userToCall: userIdToCall, signalData: data, from: user._id });
    });

    peer.on("stream", (remoteStream) => {
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
    });

    setPeerInstance(peer);
  };


  useEffect(() => {
    socket.on("incomingCall", ({ from, signal }) => {
      // show modal instead of window.confirm
      setIncomingCall({ from, signal });
    });

    socket.on("callAccepted", ({ signal }) => {
      if (peerInstance) {
        peerInstance.signal(signal);
        setCallInProgress(true);
      }
    });

    return () => {
      socket.off("incomingCall");
      socket.off("callAccepted");
    };
  }, [peerInstance, localStream]);

  // -------------------- GET OTHER USER ID --------------------
  const getOtherUserId = () => {
    if (!selectedChat || selectedChat.isGroupChat) return null;
    const otherUser = selectedChat.users.find(u => u._id !== user._id);
    return otherUser?._id;
  };
  // -------------------- RENDER --------------------
  const filteredChats = chats.filter((chat) =>
    getChatName(chat).toLowerCase().includes(chatSearch.toLowerCase())
  );

  return (
    <Box position="relative" minH="100vh" overflow="hidden" fontFamily="'Poppins', sans-serif">
      {/* Background video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: -1,
        }}
      >
        <source src={chatBgDefault} type="video/mp4" />
      </video>

      <Box p={5} position="relative" zIndex={1}>
        {/* Header */}
        <HStack spacing={3} mb={3}>
          {/* Notifications */}
          <Button
            colorScheme="yellow"
            onClick={() => {
              if (notifications.length === 0) {
                toast({ title: "No new notifications", status: "info", duration: 2000 });
              } else {
                let text = notifications
                  .map((n) => `${n.sender?.name}: ${n.message?.content}`)
                  .join("\n");
                alert(text); // 👉 Replace with a proper dropdown/modal later
              }
            }}
          >
            🔔 {notifications.filter((n) => !n.isRead).length}
          </Button>

          {/* Video Call toggle */}
          <Button
            size="sm"
            colorScheme="yellow"
            onClick={() => setIsVideoCallOpen(prev => !prev)}
          >
            <FaVideo /> Video Call
          </Button>
        </HStack>

        <HStack
          justify="space-between"
          mb={5}
          p={4}
          borderRadius="2xl"
          bg={glassBg}
          backdropFilter="blur(20px)"
          boxShadow="0 4px 30px rgba(255, 223, 0, 0.4)"
          border="1px solid rgba(255, 223, 0, 0.3)"
        >
          <HStack spacing={3}>
            <Avatar src={profilePic || undefined} name={user?.name} size="lg" border="2px solid #f1d848ff" />
            <Text fontSize="2xl" fontWeight="extrabold" bgGradient="linear(to-r, yellow.100, black)" bgClip="text">
              Welcome, {user?.name}
            </Text>
          </HStack>

          <HStack spacing={2}>
            <IconButton
              aria-label="Toggle Theme"
              icon={colorMode === "dark" ? <FaSun /> : <FaMoon />}
              onClick={toggleColorMode}
              variant="ghost"
            />
            <Button variant="outline" colorScheme="yellow" onClick={onOpen}>
              Profile
            </Button>
            <Button leftIcon={<FaUsers />} colorScheme="yellow" onClick={onGroupOpen}>
              New Group
            </Button>
            <Button
              bg="yellow.400"
              onClick={() => {
                localStorage.removeItem("userInfo");
                navigate("/");
              }}
            >
              Logout
            </Button>
          </HStack>
        </HStack>

        {/* Profile & Group Modals */}
        <Modal isOpen={isOpen} onClose={onClose} isCentered>
          <ModalOverlay />
          <ModalContent bg={glassBg} backdropFilter="blur(15px)">
            <ModalHeader color={headerTextColor}>Profile Picture Setup</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <Input type="file" accept="image/*" onChange={handleProfileUpload} />
              {profilePic && (
                <Box mt={3} textAlign="center">
                  <Avatar size="xl" src={profilePic} border="3px solid #FFD700" />
                </Box>
              )}
            </ModalBody>
            <ModalFooter>
              <Button colorScheme="yellow" mr={3} onClick={onClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        <Modal isOpen={isGroupOpen} onClose={onGroupClose} isCentered>
          <ModalOverlay />
          <ModalContent bg={glassBg} backdropFilter="blur(15px)">
            <ModalHeader color={headerTextColor}>Create Group Chat</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <Input
                placeholder="Group Name"
                mb={3}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
              <Text mb={2} color={headerTextColor}>
                Select Users:
              </Text>
              <CheckboxGroup colorScheme="yellow" value={selectedUsers} onChange={setSelectedUsers}>
                <Stack>
                  {users.map((u) => (
                    <Checkbox key={u._id} value={u._id}>
                      {u.name}
                    </Checkbox>
                  ))}
                </Stack>
              </CheckboxGroup>
            </ModalBody>
            <ModalFooter>
              <Button colorScheme="yellow" mr={3} onClick={handleCreateGroup}>
                Create
              </Button>
              <Button onClick={onGroupClose}>Cancel</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Chat Layout */}
        <HStack align="start" spacing={6}>
          {/* Chat List */}
          <Box
            flex="1"
            maxW="350px"
            p={3}
            borderRadius="2xl"
            bg={glassBg}
            backdropFilter="blur(16px)"
            boxShadow="0 4px 25px rgba(255, 223, 0, 0.3)"
            border="1px solid rgba(255, 223, 0, 0.2)"
            height="75vh"
            overflowY="auto"
          >
            {/* Search */}
            <HStack mb={3} p={2} borderRadius="xl" bg="blackAlpha.900" border="1px solid #FFD700">
              <FaSearch color="#FFD700" />
              <Input
                placeholder="Search chats..."
                variant="unstyled"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                color="yellow.200"
                _placeholder={{ color: "yellow.400" }}
              />
            </HStack>
            <VStack align="stretch" spacing={3}>
              {filteredChats.map((chat) => (
                <Box
                  key={chat._id}
                  p={3}
                  borderRadius="xl"
                  transition="all 0.25s ease"
                  bg={selectedChat?._id === chat._id ? "yellow.300" : "transparent"}
                  cursor="pointer"
                  onClick={async () => {
                    setSelectedChat(chat);

                    // mark notifications for this chat as read & remove them from state
                    const unreadNotifs = notifications.filter(
                      (n) => n.chatId === chat._id && !n.isRead
                    );

                    for (const notif of unreadNotifs) {
                      try {
                        const config = { headers: { Authorization: `Bearer ${user.token}` } };
                        await axios.put(
                          `${ENDPOINT}/api/notification/${notif._id}/read`,
                          {},
                          config
                        );

                        // update state → mark as read + remove from list
                        setNotifications((prev) =>
                          prev
                            .map((n) =>
                              n._id === notif._id ? { ...n, isRead: true } : n
                            )
                            .filter((n) => n.chatId !== chat._id) // remove from bell after opening chat
                        );
                      } catch (err) {
                        console.error("Failed to mark notification as read", err);
                      }
                    }
                  }}
                  _hover={{ bg: chatItemHover, transform: "scale(1.03)" }}
                  boxShadow={
                    selectedChat?._id === chat._id
                      ? "0 4px 15px rgba(255, 223, 0, 0.4)"
                      : "sm"
                  }
                >
                  <Text fontWeight="bold" noOfLines={1}>
                    {getChatName(chat)}
                  </Text>
                  {chat.latestMessage && (
                    <Text fontSize="sm" isTruncated opacity={0.8}>
                      {chat.latestMessage.sender?.name}: {chat.latestMessage.content}
                    </Text>
                  )}
                </Box>
              ))}
            </VStack>

          </Box>

          {/* Chat Box */}
          <Box
            flex="2"
            p={3}
            borderRadius="2xl"
            bg={glassBg}
            backdropFilter="blur(18px)"
            boxShadow="0 4px 25px rgba(255, 223, 0, 0.35)"
            border="1px solid rgba(255, 223, 0, 0.2)"
            height="75vh"
            display="flex"
            flexDirection="column"
          >
            {/* Chat Header */}
            <Box pb={2}>
              <Text fontWeight="bold" fontSize="xl" color={headerTextColor}>
                {selectedChat ? getChatName(selectedChat) : "Select a chat"}
              </Text>
              {selectedChat?.isGroupChat && (
                <HStack flexWrap="wrap" mt={2}>
                  {selectedChat.users.map((u) => (
                    <Tag key={u._id} size="md" borderRadius="full" variant="solid" colorScheme="yellow">
                      <TagLabel>{u.name}</TagLabel>
                    </Tag>
                  ))}
                </HStack>
              )}
            </Box>
            <Divider mb={2} borderColor="yellow.300" />
            {/*message*/}
            <Box flex="1" overflowY="auto" mb={2} px={1} display="flex" flexDirection="column">
              {selectedChat && (
                <ScrollableChat
                  messages={messages}
                  user={user}
                  onReact={handleReact}
                  onDelete={handleDeleteMessage}
                  onEdit={(msg) => {
                    setEditingMessage(msg);
                    setNewMessage(msg.content);
                  }}
                  onForward={(msg) => {
                    setForwardingMessage(msg);
                    onForwardOpen();
                  }}
                />
              )}
            </Box>


            {/* Forward Modal */}
            <Modal isOpen={isForwardModalOpen} onClose={onForwardClose}>
              <ModalOverlay />
              <ModalContent>
                <ModalHeader>Forward Message</ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  {chats.map((chat) => (
                    <Box
                      key={chat._id}
                      p={2}
                      mb={2}
                      borderWidth="1px"
                      borderRadius="md"
                      cursor="pointer"
                      _hover={{ bg: "yellow.400", color: "black" }}
                      onClick={() => handleForwardMessage(forwardingMessage, chat._id)}
                    >
                      {chat.isGroupChat
                        ? chat.chatName
                        : chat.users.find((u) => u._id !== user._id)?.name}
                    </Box>

                  ))}
                </ModalBody>
              </ModalContent>
            </Modal>

            {/* Incoming Call Modal */}
            {incomingCall && !callAccepted && (
              <Box
                position="absolute"
                bottom="200px"
                right="20px"
                p={3}
                borderRadius="xl"
                bg="rgba(0,0,0,0.8)"
                border="1px solid #FFD700"
                w="250px"
                zIndex={20}
              >
                <Text fontWeight="bold" color="yellow.200" mb={2}>
                  Incoming call from {users.find(u => u._id === incomingCall.from)?.name || "Unknown"}
                </Text>
                <HStack spacing={2} justify="center">
                  <Button
                    size="sm"
                    colorScheme="green"
                    onClick={() => {
                      const peer = new Peer({ initiator: false, trickle: false, stream: localStream });
                      peer.on("signal", (data) => {
                        socket.emit("answerCall", { to: incomingCall.from, signalData: data });
                      });
                      peer.on("stream", (remoteStream) => {
                        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
                      });
                      peer.signal(incomingCall.signal);
                      setCallAccepted(true);
                      setPeerInstance(peer);
                      setIncomingCall(null);
                      setCallInProgress(true);
                    }}
                  >
                    Accept
                  </Button>
                  <Button size="sm" colorScheme="red" onClick={() => setIncomingCall(null)}>
                    Decline
                  </Button>
                </HStack>
              </Box>
            )}

            {/* Video Call Modal */}
            {isVideoCallOpen && (
              <Box
                position="absolute"
                bottom="100px"
                right="20px"
                p={3}
                borderRadius="xl"
                bg="rgba(0,0,0,0.7)"
                border="1px solid #FFD700"
                w="250px"
                zIndex={10}
                boxShadow="lg"
              >
                {!videoCallUser ? (
                  <VStack spacing={2}>
                    <Text fontWeight="bold" color="yellow.200">Select user to call:</Text>
                    {users.filter(u => u._id !== user._id).map(u => (
                      <Button
                        key={u._id}
                        size="sm"
                        colorScheme="yellow"
                        w="full"
                        onClick={() => setVideoCallUser(u)}
                      >
                        {u.name}
                      </Button>
                    ))}
                    <Button size="sm" colorScheme="red" onClick={() => setIsVideoCallOpen(false)}>Cancel</Button>
                  </VStack>
                ) : (
                  <VStack spacing={2}>
                    <HStack spacing={2} mb={2} justify="center">
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        style={{ width: "100px", height: "75px", borderRadius: "8px", objectFit: "cover" }}
                      />
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        style={{ width: "100px", height: "75px", borderRadius: "8px", objectFit: "cover" }}
                      />
                    </HStack>
                    <HStack spacing={2} justify="center">
                      <Button size="sm" colorScheme="yellow" onClick={startLocalStream}>Start</Button>
                      <Button size="sm" colorScheme="green" onClick={() => callUser(videoCallUser._id)}>Call</Button>
                      <Button size="sm" colorScheme="red" onClick={() => { setIsVideoCallOpen(false); setVideoCallUser(null); }}>Close</Button>
                    </HStack>
                  </VStack>
                )}
              </Box>
            )}

            {/* Message Input */}
            {selectedChat && (
              <HStack spacing={2} mt={2} bg="blackAlpha.900" p={2} borderRadius="2xl" border="1px solid #FFD700">
                <Input
                  bg="blackAlpha.900"
                  color="yellow.200"
                  placeholder="Type a message..."
                  border="none"
                  _focus={{ border: "none", boxShadow: "none" }}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSendMessage(); }}
                />
                <Button onClick={() => setShowEmojiPicker(prev => !prev)} bg="yellow.400" color="black">😊</Button>
                <Input type="file" display="none" id="mediaUpload" onChange={(e) => handleMediaUpload(e.target.files[0])} />
                <Button onClick={() => document.getElementById("mediaUpload").click()} bg="yellow.400" color="black">📎</Button>
                <Button colorScheme="yellow" onClick={handleSendMessage}>{editingMessage ? "Edit" : "Send"}</Button>
              </HStack>
            )}

            {/* Emoji Picker */}
            {showEmojiPicker && (
              <Box ref={emojiPickerRef} position="absolute" bottom="80px" right="30px" zIndex={2}>
                <EmojiPicker onEmojiClick={(emojiData) => setNewMessage(prev => prev + (emojiData?.emoji || ""))} />
              </Box>
            )}

          </Box>
        </HStack>
      </Box>
    </Box>
  );
};

export default ChatPage;