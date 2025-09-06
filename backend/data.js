const chats = [
  {
    _id: "1",
    users: ["Abihail", "Clara"],
    latestMessage: {
      sender: "Abihail",
      content: "Hey Clara!",
    },
  },
  {
    _id: "2",
    users: ["Jerusha", "Abihail"],
    latestMessage: {
      sender: "Jerusha",
      content: "Where are you?",
    },
  },
  {
    _id: "3",
    users: ["Clara", "Jerusha"],
    latestMessage: {
      sender: "Clara",
      content: "See you soon!",
    },
  },
];

module.exports = { chats };

