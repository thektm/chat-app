import { User } from '../contexts/AuthContext';
import { ChatRoom, Message } from '../contexts/ChatContext';

export const mockUsers: User[] = [
  {
    id: '1',
    username: 'user1',
    email: 'user1@example.com',
    avatar: 'https://via.placeholder.com/100x100?text=U1',
    firstName: 'John',
    lastName: 'Doe',
  },
  {
    id: '2',
    username: 'user2',
    email: 'user2@example.com',
    avatar: 'https://via.placeholder.com/100x100?text=U2',
    firstName: 'Jane',
    lastName: 'Smith',
  },
  // add more
];

export const mockChats: ChatRoom[] = [
  {
    id: 'chat1',
    other_participant: {
      profile_id: '2',
      user_id: 2,
      username: 'user2',
      email: 'user2@example.com',
      first_name: 'Jane',
      last_name: 'Smith',
      bio: null,
      profile_images: [],
      last_seen: '2023-10-01T10:00:00Z',
      online_status: true,
    },
    created_at: '2023-10-01T09:00:00Z',
    last_message: {
      id: 'msg1',
      sender: 2,
      sender_profile: {
        profile_id: '2',
        user_id: 2,
        username: 'user2',
        email: 'user2@example.com',
        first_name: 'Jane',
        last_name: 'Smith',
        bio: null,
        profile_images: [],
        last_seen: '2023-10-01T10:00:00Z',
        online_status: true,
      },
      content: 'Hello!',
      voice_message: null,
      timestamp: '2023-10-01T10:00:00Z',
      is_read: true,
    },
    unreadCount: 0,
  },
  {
    id: 'chat2',
    other_participant: {
      profile_id: '3',
      user_id: 3,
      username: 'user3',
      email: 'user3@example.com',
      first_name: 'Bob',
      last_name: 'Johnson',
      bio: null,
      profile_images: [],
      last_seen: '2023-10-01T11:00:00Z',
      online_status: false,
    },
    created_at: '2023-10-01T10:00:00Z',
    last_message: {
      id: 'msg2',
      sender: 3,
      sender_profile: {
        profile_id: '3',
        user_id: 3,
        username: 'user3',
        email: 'user3@example.com',
        first_name: 'Bob',
        last_name: 'Johnson',
        bio: null,
        profile_images: [],
        last_seen: '2023-10-01T11:00:00Z',
        online_status: false,
      },
      content: 'How are you?',
      voice_message: null,
      timestamp: '2023-10-01T11:00:00Z',
      is_read: false,
    },
    unreadCount: 1,
  },
];

export const mockMessages: { [chatId: string]: Message[] } = {
  chat1: [
    {
      id: 'msg1',
      sender: 2,
      sender_profile: {
        profile_id: '2',
        user_id: 2,
        username: 'user2',
        email: 'user2@example.com',
        first_name: 'Jane',
        last_name: 'Smith',
        bio: null,
        profile_images: [],
        last_seen: '2023-10-01T10:00:00Z',
        online_status: true,
      },
      content: 'Hello!',
      voice_message: null,
      timestamp: '2023-10-01T10:00:00Z',
      is_read: true,
    },
    {
      id: 'msg3',
      sender: 1,
      sender_profile: {
        profile_id: '1',
        user_id: 1,
        username: 'user1',
        email: 'user1@example.com',
        first_name: 'John',
        last_name: 'Doe',
        bio: null,
        profile_images: [],
        last_seen: '2023-10-01T10:05:00Z',
        online_status: true,
      },
      content: 'Hi there!',
      voice_message: null,
      timestamp: '2023-10-01T10:05:00Z',
      is_read: true,
    },
  ],
  chat2: [
    {
      id: 'msg2',
      sender: 3,
      sender_profile: {
        profile_id: '3',
        user_id: 3,
        username: 'user3',
        email: 'user3@example.com',
        first_name: 'Bob',
        last_name: 'Johnson',
        bio: null,
        profile_images: [],
        last_seen: '2023-10-01T11:00:00Z',
        online_status: false,
      },
      content: 'How are you?',
      voice_message: null,
      timestamp: '2023-10-01T11:00:00Z',
      is_read: false,
    },
  ],
};

export const login = (username: string, password: string): User | null => {
  const user = mockUsers.find(u => u.username === username);
  if (user && password === 'pass') { // simple mock
    return user;
  }
  return null;
};