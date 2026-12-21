import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  createCommunity,
  createPost,
  createThread,
  followUser,
  getProfile,
  getPeople,
  getFollowers,
  getFollowing,
  updateProfile,
  getNotifications,
  getThread,
  getThreads,
  getCommunities,
  getHomeFeed,
  getExploreFeed,
  getPostComments,
  createPostComment,
  deletePost,
  deletePostComment,
  togglePostLike,
  togglePostBookmark,
  reportPost,
  joinCommunity,
  leaveCommunity,
  markNotificationsRead,
  sendThreadMessage,
  unfollowUser,
  uploadMedia,
} from "./api.js";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Bell,
  Bookmark,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Compass,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  FileImage,
  Flag,
  Globe2,
  Hash,
  Heart,
  Home,
  ImagePlus,
  Info,
  Link2,
  ListFilter,
  MapPin,
  MessageCircle,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  Smile,
  Sparkles,
  Sun,
  Tag,
  ThumbsUp,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";

const navItems = [
  { id: "Home", icon: Home },
  { id: "Explore", icon: Compass },
  { id: "Messages", icon: MessageCircle },
  { id: "Groups", icon: Users },
  { id: "Bookmarks", icon: Bookmark },
];

function readStore(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function Avatar({
  name,
  initials,
  tone = "violet",
  size = "md",
  online = false,
}) {
  return (
    <span className={`avatar ${tone} ${size}`} aria-label={name || initials}>
      {initials ||
        name
          ?.split(" ")
          .map((x) => x[0])
          .slice(0, 2)
          .join("")}{" "}
      {online && <i />}
    </span>
  );
}

function IconButton({ icon: Icon, label, onClick, className = "" }) {
  return (
    <button
      className={`icon-button ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon size={18} />
    </button>
  );
}

function Pill({ children, active = false, onClick }) {
  return (
    <button onClick={onClick} className={`pill ${active ? "active" : ""}`}>
      {children}
    </button>
  );
}

const PAGE_PATHS = {
  Home: "/home",
  Explore: "/explore",
  Messages: "/messages",
  Groups: "/groups",
  Bookmarks: "/bookmarks",
  Profile: "/profile",
  Settings: "/settings",
};

function getPageFromPath() {
  const entry = Object.entries(PAGE_PATHS).find(
    ([, path]) => path === window.location.pathname,
  );

  return entry ? entry[0] : "Home";
}

function App({ user, onLogout }) {
  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Kaksa member";

  const handle = user?.username || "member";
  const initials = displayName
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const [theme, setTheme] = useState(() => readStore("orbit-theme", "dark"));
  const [active, setActive] = useState(getPageFromPath);

  const navigate = (page) => {
    const path = PAGE_PATHS[page] || "/home";

    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }

    setActive(page);
  };

  useEffect(() => {
    if (window.location.pathname === "/") {
      window.history.replaceState({}, "", "/home");
    }

    const handlePopState = () => {
      setActive(getPageFromPath());
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const [posts, setPosts] = useState([]);
  const [explorePosts, setExplorePosts] = useState([]);
  const [explorePeriod, setExplorePeriod] = useState("all");
  const [suggestions, setSuggestions] = useState([]);
  const [explorePeople, setExplorePeople] = useState([]);
  const [notificationItems, setNotificationItems] = useState([]);
  const [newMessageUsername, setNewMessageUsername] = useState("");
  const [showNewMessage, setShowNewMessage] = useState(false);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postError, setPostError] = useState("");
  const [publishing, setPublishing] = useState(false);

  const [communities, setCommunities] = useState([]);
  const [communitySearch, setCommunitySearch] = useState("");
  const [communitiesLoading, setCommunitiesLoading] = useState(false);
  const [communityError, setCommunityError] = useState("");

  const [composer, setComposer] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("For you");
  const [profileTab, setProfileTab] = useState("Posts");
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState(false);
  const [messages, setMessages] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [chatText, setChatText] = useState("");
  const [chatHistory, setChatHistory] = useState({});
  const [followed, setFollowed] = useState([]);
  const [commentTarget, setCommentTarget] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [reportTarget, setReportTarget] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [settings, setSettings] = useState(() =>
    readStore("orbit-settings", {
      private: false,
      online: true,
      personalized: true,
      compact: false,
      textScale: 110,
    }),
  );

  const [profileEdit, setProfileEdit] = useState(false);

  // Followers/following list state.
  const [peopleModal, setPeopleModal] = useState(null);
  const [peopleModalItems, setPeopleModalItems] = useState([]);
  const [peopleModalLoading, setPeopleModalLoading] = useState(false);
  const [peopleModalError, setPeopleModalError] = useState("");

  const toast = (message) => {
    setNotice(message);
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => setNotice(""), 2600);
  };

  const mapPost = (post) => ({
    ...post,
    user: post.author?.username || "Kaksa member",
    handle: post.author?.username || "member",
    text: post.text || "",
    time: new Date(post.created_at).toLocaleString(),
    scope: "Public",
    tags: post.tagged_users || [],
    likes: post.likes_count || 0,
    comments: [],
    liked: Boolean(post.liked),
    saved: Boolean(post.saved),
    hideLikes: post.hide_like_counts,
    hideComments: post.hide_comments,
    canDelete: Boolean(post.can_delete),
    image: post.media?.[0]?.url || null,
  });

  const refreshPosts = async () => {
    setPostsLoading(true);
    setPostError("");

    try {
      const result = await getHomeFeed();
      const items = Array.isArray(result) ? result : result.results || [];
      setPosts(items.map(mapPost));
    } catch (error) {
      setPostError(error.message || "Could not load posts.");
    } finally {
      setPostsLoading(false);
    }
  };

  useEffect(() => {
    refreshPosts();
  }, []);

  useEffect(() => {
    if (handle) {
      getProfile(handle)
        .then((profile) => {
          setProfileData(profile);
          setSettings((current) => ({
            ...current,
            private: Boolean(profile?.is_private),
          }));
        })
        .catch(() => {});
    }
  }, [handle]);

  useEffect(() => {
    getPeople()
      .then(setSuggestions)
      .catch(() => {});
  }, []);

  useEffect(() => {
    getNotifications()
      .then(setNotificationItems)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (active !== "Messages") return;

    getThreads()
      .then((items) => {
        setMessages(
          items.map((thread) => ({
            id: thread.id,
            name: thread.user.username,
            avatar: thread.user.username.slice(0, 2).toUpperCase(),
            tone: "violet",
            last: thread.last_message,
            time: new Date(thread.updated_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          })),
        );

        setSelectedChat((current) => current || items[0]?.id || null);
      })
      .catch(() => {});
  }, [active]);

  useEffect(() => {
    if (active !== "Messages" || !selectedChat) return;

    getThread(selectedChat)
      .then((thread) =>
        setChatHistory((current) => ({
          ...current,
          [selectedChat]: thread.messages.map((message) => ({
            ...message,
            from: message.sender_id === user.id ? "me" : "them",
            time: new Date(message.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          })),
        })),
      )
      .catch(() => {});
  }, [active, selectedChat, user.id]);

  useEffect(() => {
    if (active !== "Explore") return;

    let cancelled = false;

    getExploreFeed(explorePeriod)
      .then((items) => {
        if (!cancelled) {
          setExplorePosts(
            (Array.isArray(items) ? items : items.results || []).map(mapPost),
          );
        }
      })
      .catch(() => {});

    getPeople(query)
      .then((items) => {
        if (!cancelled) setExplorePeople(items);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [active, query, explorePeriod]);

  useEffect(() => {
    if (!commentTarget) return;

    getPostComments(commentTarget)
      .then((comments) => {
        updatePost(commentTarget, (post) => ({
          ...post,
          comments: comments.map((comment) => ({
            id: comment.id,
            user: comment.author?.username || "Kaksa member",
            text: comment.body,
            canDelete: comment.can_delete,
          })),
        }));
      })
      .catch((error) =>
        toast(error.message || "Could not load comments."),
      );
  }, [commentTarget]);

  // Load communities on Home and Groups so the Home sidebar can show
  // the communities the current user has joined.
  useEffect(() => {
    if (active !== "Groups" && active !== "Home") return;

    let cancelled = false;

    setCommunitiesLoading(true);
    setCommunityError("");

    getCommunities(active === "Groups" ? communitySearch : "")
      .then((items) => {
        if (!cancelled) {
          setCommunities(Array.isArray(items) ? items : items.results || []);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setCommunityError(
            error.message || "Could not load communities.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCommunitiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active, communitySearch]);

  const handleCreateCommunity = async (community) => {
    try {
      const created = await createCommunity(community);

      setCommunities((items) => [
        { ...created, joined: true },
        ...items.filter((item) => item.id !== created.id),
      ]);

      toast("Community created.");
    } catch (error) {
      toast(error.message || "Could not create the community.");
    }
  };

  const handleCommunityMembership = async (community) => {
    try {
      const result = community.joined
        ? await leaveCommunity(community.id)
        : await joinCommunity(community.id);

      setCommunities((items) =>
        items.map((item) =>
          item.id === community.id ? result.community : item,
        ),
      );

      toast(
        result.community?.joined
          ? "You joined the community."
          : "You left the community.",
      );
    } catch (error) {
      toast(error.message || "Could not update membership.");
    }
  };

  const loadPeopleList = async (type) => {
    setPeopleModal(type);
    setPeopleModalItems([]);
    setPeopleModalError("");
    setPeopleModalLoading(true);

    try {
      const result =
        type === "Followers"
          ? await getFollowers(handle)
          : await getFollowing(handle);

      setPeopleModalItems(Array.isArray(result) ? result : result.results || []);
    } catch (error) {
      setPeopleModalError(
        error.message || `Could not load ${type.toLowerCase()}.`,
      );
    } finally {
      setPeopleModalLoading(false);
    }
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("orbit-theme", JSON.stringify(theme));
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("orbit-settings", JSON.stringify(settings));
  }, [settings]);

  const updatePost = (id, fn) =>
    setPosts((items) => items.map((post) => (post.id === id ? fn(post) : post)));

  const filteredPosts = useMemo(
    () =>
      posts.filter(
        (post) =>
          (active === "Bookmarks" ? post.saved : true) &&
          (!query ||
            [post.user, post.handle, post.text, ...post.tags]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (filter === "For you" || post.scope === "Public"),
      ),
    [posts, active, query, filter],
  );

  const joinedCommunities = useMemo(
    () => communities.filter((community) => community.joined),
    [communities],
  );

  const activeChat = messages.find((message) => message.id === selectedChat) || {
    id: 0,
    name: "No conversations yet",
    avatar: "",
    tone: "violet",
  };

  const chatItems = chatHistory[selectedChat] || [];

  const toggleFollow = async (person) => {
    const id = typeof person === "object" ? person.id : null;
    if (!id) return;

    try {
      if (person.is_following) {
        await unfollowUser(id);
      } else {
        await followUser(id);
      }

      const replace = (items) =>
        items.map((item) =>
          item.id === id
            ? { ...item, is_following: !person.is_following }
            : item,
        );

      setSuggestions(replace);
      setExplorePeople(replace);
      setPeopleModalItems(replace);

      // Refresh profile counts after following/unfollowing.
      getProfile(handle).then(setProfileData).catch(() => {});
    } catch (error) {
      toast(error.message || "Could not update follow status.");
    }
  };

  const addComment = async (id) => {
    if (!commentText.trim()) return;

    try {
      await createPostComment(id, commentText.trim());
      const comments = await getPostComments(id);

      updatePost(id, (post) => ({
        ...post,
        comments: comments.map((comment) => ({
          id: comment.id,
          user: comment.author?.username || "Kaksa member",
          text: comment.body,
          canDelete: comment.can_delete,
        })),
        commentsCount: (post.commentsCount || 0) + 1,
      }));

      setCommentText("");
      setCommentTarget(null);
      toast("Comment added");
    } catch (error) {
      toast(error.message || "Could not add comment.");
    }
  };

  const sendMessage = async () => {
    if (!chatText.trim()) return;

    if (!selectedChat) {
      toast("Choose a conversation first.");
      return;
    }

    try {
      const sent = await sendThreadMessage(selectedChat, chatText.trim());

      setChatHistory((current) => ({
        ...current,
        [selectedChat]: [
          ...(current[selectedChat] || []),
          {
            ...sent,
            from: "me",
            time: new Date(sent.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ],
      }));

      setChatText("");
    } catch (error) {
      toast(error.message || "Could not send message.");
    }
  };

  const startConversation = async (event) => {
    event?.preventDefault?.();

    if (!newMessageUsername.trim()) return;

    try {
      const thread = await createThread(newMessageUsername.trim());

      setSelectedChat(thread.id);
      setNewMessageUsername("");
      setShowNewMessage(false);

      setMessages((items) => [
        {
          id: thread.id,
          name: thread.user.username,
          avatar: thread.user.username.slice(0, 2).toUpperCase(),
          tone: "violet",
          last: thread.last_message,
          time: new Date(thread.updated_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
        ...items.filter((item) => item.id !== thread.id),
      ]);
    } catch (error) {
      toast(error.message || "Could not start conversation.");
    }
  };

  const removePost = async (postId) => {
    try {
      await deletePost(postId);

      setPosts((items) => items.filter((post) => post.id !== postId));
      setExplorePosts((items) => items.filter((post) => post.id !== postId));

      toast("Post deleted.");
    } catch (error) {
      toast(error.message || "Could not delete post.");
    }
  };

  const titleMap = {
    Home: "Your space",
    Explore: "Explore",
    Messages: "Messages",
    Groups: "Communities",
    Bookmarks: "Saved posts",
    Profile: "Your profile",
    Settings: "Settings",
  };

  return (
    <div
      className="app-shell"
      style={{ "--kaksa-ui-scale": (Number(settings.textScale) || 110) / 100 }}
    >
      <style>{`
        .app-shell { zoom: var(--kaksa-ui-scale, 1.1); }
        .people-modal {
          width: min(620px, 94vw) !important;
          max-width: 620px !important;
          min-width: min(340px, 94vw);
          max-height: 82vh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .people-modal .people-list {
          width: 100%;
          min-width: 0;
          overflow-y: auto;
          padding: 8px 4px 12px;
        }
        .people-modal .person-row {
          display: grid !important;
          grid-template-columns: 48px minmax(0, 1fr) auto;
          align-items: center;
          column-gap: 14px;
          width: 100%;
          min-height: 76px;
          padding: 12px 14px;
          box-sizing: border-box;
        }
        .people-modal .person-row > span { min-width: 0; overflow-wrap: anywhere; }
        .people-modal .person-row > span b { display: block; font-size: 16px; line-height: 1.4; }
        .people-modal .person-row > span small { display: block; font-size: 14px; line-height: 1.45; }
        .people-modal .follow-button {
          display: inline-flex !important;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto !important;
          width: auto !important;
          min-width: 112px;
          min-height: 42px;
          padding: 9px 16px !important;
          white-space: nowrap !important;
          font-size: 14px !important;
          box-sizing: border-box;
        }
        .profile-counts {
          display: grid !important;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          align-items: stretch;
          width: 100%;
          gap: 12px;
        }
        .profile-counts > button, .profile-counts > div {
          display: flex !important;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-width: 0;
          min-height: 76px;
          padding: 12px 8px !important;
          text-align: center;
          box-sizing: border-box;
        }
        .profile-counts b { font-size: 21px !important; line-height: 1.25; }
        .profile-counts small { font-size: 14px !important; line-height: 1.4; white-space: nowrap; }
        .text-size-setting { padding: 18px 0; }
        .text-size-controls { display: grid; grid-template-columns: minmax(0, 1fr) 92px; gap: 14px; align-items: center; margin-top: 14px; }
        .text-size-controls input[type=range] { width: 100%; min-height: 32px; }
        .text-size-controls input[type=number] { width: 100%; min-height: 42px; padding: 8px 10px; box-sizing: border-box; }
        .text-size-preview { font-size: 15px; line-height: 1.55; margin-top: 10px; }
        @media (max-width: 480px) {
          .people-modal .person-row { grid-template-columns: 40px minmax(0, 1fr); row-gap: 10px; }
          .people-modal .follow-button { grid-column: 2; justify-self: start; }
          .profile-counts { gap: 5px; }
          .profile-counts small { white-space: normal; }
        }
      `}</style>
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("Home")}>
          <span className="brand-mark">
            <span />
          </span>
          <span>
            kaksa<span className="brand-dot">.</span>
          </span>
        </button>

        <nav className="main-nav">
          {navItems.map(({ id, icon: Icon, badge }) => (
            <button
              key={id}
              className={active === id ? "selected" : ""}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              <span>{id === "Groups" ? "Communities" : id}</span>
              {badge && <em>{badge}</em>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={
              active === "Settings" ? "user-mini selected" : "user-mini"
            }
            onClick={() => navigate("Profile")}
          >
            <Avatar initials={initials} tone="violet" />
            <span>
              <b>{displayName}</b>
              <small>@{handle}</small>
            </span>
            <MoreHorizontal size={18} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark">
              <span />
            </span>
            kaksa<span className="brand-dot">.</span>
          </div>

          <div className="breadcrumb">
            <b>{titleMap[active] || active}</b>
          </div>

          <div className="top-actions">
            <label className="search-box">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Kaksa"
              />
              <kbd>⌘ K</kbd>
            </label>

            <IconButton
              icon={theme === "dark" ? Sun : Moon}
              label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            />

            <div className="notification-wrap">
              <IconButton
                icon={Bell}
                label="Notifications"
                onClick={() => setNotifications((value) => !value)}
              />

              {notifications && (
                <div className="notification-pop">
                  <div className="pop-head">
                    <b>Notifications</b>

                    <button
                      onClick={async () => {
                        await markNotificationsRead();
                        setNotificationItems((items) =>
                          items.map((item) => ({ ...item, read: true })),
                        );
                      }}
                    >
                      Mark all read
                    </button>

                    <button onClick={() => setNotifications(false)}>
                      <X size={15} />
                    </button>
                  </div>

                  {notificationItems.length ? (
                    notificationItems.map((item) => (
                      <button
                        className={
                          item.read
                            ? "notification-item read"
                            : "notification-item"
                        }
                        key={item.id}
                        onClick={async () => {
                          await markNotificationsRead(item.id);
                          setNotificationItems((items) =>
                            items.map((current) =>
                              current.id === item.id
                                ? { ...current, read: true }
                                : current,
                            ),
                          );
                        }}
                      >
                        <b>{item.actor}</b>
                        <span>{item.text}</span>
                      </button>
                    ))
                  ) : (
                    <p className="muted">No notifications yet.</p>
                  )}
                </div>
              )}
            </div>

            <Avatar initials={initials} tone="violet" size="sm" />

            <button className="logout-button" onClick={onLogout}>
              Log out
            </button>
          </div>
        </header>

        <div className="content-wrap">
          {active === "Home" && (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">
                    <span className="live-dot" /> YOUR SPACE
                  </div>

                  <h1>
                    Good afternoon, {displayName}
                    <span className="wave">✳</span>
                  </h1>

                  <p>Share updates and see what your communities are posting.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => setComposer(true)}
                >
                  <Plus size={18} /> Create post
                </button>
              </section>

              <div className="home-grid">
                <section className="feed-column">
                  <div className="feed-toolbar">
                    <div className="feed-tabs">
                      {["For you", "Public"].map((item) => (
                        <button
                          key={item}
                          className={filter === item ? "active" : ""}
                          onClick={() => setFilter(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>

                    <button
                      className="filter-button"
                      onClick={() =>
                        toast("Feed preferences are available in Settings")
                      }
                    >
                      <ListFilter size={16} /> Filter
                    </button>
                  </div>

                  {postError && (
                    <div className="auth-error" role="alert">
                      {postError} <button onClick={refreshPosts}>Retry</button>
                    </div>
                  )}

                  {postsLoading ? (
                    <div className="empty-state">Loading posts…</div>
                  ) : null}

                  {filteredPosts.length ? (
                    filteredPosts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        onLike={async () => {
                          try {
                            const result = await togglePostLike(post.id);
                            updatePost(post.id, (item) => ({
                              ...item,
                              liked: result.liked,
                              likes: result.likes_count,
                            }));
                          } catch (error) {
                            toast(error.message || "Could not update like.");
                          }
                        }}
                        onSave={async () => {
                          try {
                            const result = await togglePostBookmark(post.id);
                            updatePost(post.id, (item) => ({
                              ...item,
                              saved: result.saved,
                            }));
                          } catch (error) {
                            toast(
                              error.message || "Could not update bookmark.",
                            );
                          }
                        }}
                        onComment={() => setCommentTarget(post.id)}
                        onReport={() => setReportTarget(post.id)}
                        canDelete={post.canDelete}
                        onDelete={() => removePost(post.id)}
                        onShare={() => {
                          navigator.clipboard?.writeText(
                            location.origin + "/#post-" + post.id,
                          );
                          toast("Post link copied");
                        }}
                        onProfile={() => navigate("Profile")}
                      />
                    ))
                  ) : !postsLoading && !postError ? (
                    <div className="empty-state">
                      <Bookmark size={26} />
                      <b>Nothing here yet</b>
                      <p>Try another feed or search term.</p>
                      <button
                        onClick={() => {
                          setQuery("");
                          setFilter("For you");
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : null}
                </section>

                <aside className="right-rail">
                  <div className="rail-card campus-card">
                    <div className="rail-card-head">
                      <span className="campus-symbol">
                        <Users size={18} />
                      </span>
                      <span className="privacy-chip">
                        <Shield size={12} /> Your communities
                      </span>
                    </div>

                    {communitiesLoading ? (
                      <p>Loading your communities…</p>
                    ) : joinedCommunities.length > 0 ? (
                      <>
                        <h3>Your communities</h3>
                        <div className="home-community-list">
                          {joinedCommunities.slice(0, 5).map((community) => (
                            <button
                              className="home-community-item"
                              key={community.id}
                              onClick={() => navigate("Groups")}
                            >
                              <span className="community-mini-icon">
                                <Hash size={15} />
                              </span>
                              <span>
                                <b>{community.name}</b>
                                <small>
                                  {community.member_count}{" "}
                                  {community.member_count === 1
                                    ? "member"
                                    : "members"}
                                </small>
                              </span>
                              <ChevronRight size={15} />
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <h3>You haven’t joined a community yet.</h3>
                        <p>
                          Find a community that interests you, or create one
                          and invite others to join.
                        </p>
                      </>
                    )}

                    <button
                      className="rail-link"
                      onClick={() => navigate("Groups")}
                    >
                      {joinedCommunities.length
                        ? "View communities"
                        : "Explore communities"}{" "}
                      <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="rail-card">
                    <div className="rail-title">
                      <b>People you may know</b>
                      <button onClick={() => navigate("Explore")}>
                        See all
                      </button>
                    </div>

                    {suggestions.slice(0, 5).map((person) => (
                      <div className="person-row" key={person.id}>
                        <Avatar
                          initials={(person.username || "?")
                            .slice(0, 2)
                            .toUpperCase()}
                          tone="violet"
                        />

                        <span>
                          <b>{person.username}</b>
                          <small>{person.bio || "Kaksa member"}</small>
                        </span>

                        <button
                          className={
                            person.is_following
                              ? "follow-button following"
                              : "follow-button"
                          }
                          onClick={() => toggleFollow(person)}
                        >
                          {person.is_following ? (
                            <Check size={15} />
                          ) : (
                            <Plus size={15} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="rail-card trending">
                    <div className="rail-title">
                      <b>Trending in Kaksa</b>
                      <Zap size={16} />
                    </div>
                    <p className="trending-empty">
                      Trending topics from the Kaksa community will appear
                      here.
                    </p>
                  </div>

                  <footer className="rail-footer">
                    About · Guidelines · Privacy · Terms
                    <br />© 2026 Kaksa
                  </footer>
                </aside>
              </div>
            </>
          )}

          {active === "Explore" && (
            <Explore
              posts={explorePosts}
              people={explorePeople}
              query={query}
              setQuery={setQuery}
              period={explorePeriod}
              setPeriod={setExplorePeriod}
              onPost={() => navigate("Home")}
              onFollow={toggleFollow}
            />
          )}

          {active === "Messages" && (
            <div className="page-heading">
              <div>
                <div className="eyebrow">YOUR CONVERSATIONS</div>
                <h1>Messages</h1>
                <p>Stay connected with your people.</p>
              </div>

              <button
                className="primary-button"
                onClick={() => setShowNewMessage((value) => !value)}
              >
                <Plus size={17} /> New message
              </button>

              {showNewMessage && (
                <form className="new-message-form" onSubmit={startConversation}>
                  <input
                    value={newMessageUsername}
                    onChange={(event) =>
                      setNewMessageUsername(event.target.value)
                    }
                    placeholder="Kaksa username"
                  />
                  <button className="primary-button" type="submit">
                    Start
                  </button>
                </form>
              )}

              <div className="messages-layout">
                <div className="chat-list">
                  <div className="chat-search">
                    <Search size={16} />
                    <input placeholder="Find a conversation" />
                  </div>

                  {messages.map((message) => (
                    <button
                      key={message.id}
                      onClick={() => setSelectedChat(message.id)}
                      className={
                        selectedChat === message.id
                          ? "chat-preview active"
                          : "chat-preview"
                      }
                    >
                      <Avatar
                        initials={message.avatar}
                        tone={message.tone}
                        online
                      />
                      <span>
                        <b>{message.name}</b>
                        <small>{message.last}</small>
                      </span>
                      <time>{message.time}</time>
                      {message.unread > 0 && <i>{message.unread}</i>}
                    </button>
                  ))}
                </div>

                <div className="chat-panel">
                  <div className="chat-top">
                    <Avatar
                      initials={activeChat.avatar}
                      tone={activeChat.tone}
                    />
                    <span>
                      <b>{activeChat.name}</b>
                      <small>
                        <i className="live-dot" /> Active recently
                      </small>
                    </span>
                    <div>
                      <IconButton
                        icon={Search}
                        label="Search conversation"
                        onClick={() =>
                          toast("Conversation search is not connected")
                        }
                      />
                      <IconButton
                        icon={MoreHorizontal}
                        label="Conversation options"
                        onClick={() => toast("Conversation options")}
                      />
                    </div>
                  </div>

                  <div className="chat-messages">
                    {chatItems.map((message, index) => (
                      <div
                        className={
                          message.from === "me"
                            ? "message-line mine"
                            : "message-line"
                        }
                        key={index}
                      >
                        <p>
                          {message.text}
                          <small>
                            {message.time}{" "}
                            {message.from === "me" && (
                              <CheckCheck size={12} />
                            )}
                          </small>
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="chat-compose">
                    <IconButton
                      icon={Paperclip}
                      label="Attach file"
                      onClick={() =>
                        toast("Attachments require backend storage")
                      }
                    />
                    <input
                      value={chatText}
                      onChange={(event) => setChatText(event.target.value)}
                      onKeyDown={(event) =>
                        event.key === "Enter" && sendMessage()
                      }
                      placeholder="Write a message..."
                      disabled={!selectedChat}
                    />
                    <IconButton
                      icon={Smile}
                      label="Add emoji"
                      onClick={() => setChatText((text) => text + " 🙂")}
                    />
                    <button
                      className="send-button"
                      onClick={sendMessage}
                      disabled={!selectedChat}
                    >
                      <Send size={17} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {active === "Groups" && (
            <Groups
              communities={communities}
              loading={communitiesLoading}
              error={communityError}
              search={communitySearch}
              setSearch={setCommunitySearch}
              onCreate={handleCreateCommunity}
              onMembership={handleCommunityMembership}
            />
          )}

          {active === "Bookmarks" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">YOUR COLLECTION</div>
                  <h1>Saved posts</h1>
                  <p>Keep the things worth coming back to.</p>
                </div>
              </div>

              <div className="narrow-feed">
                {filteredPosts.length ? (
                  filteredPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onLike={async () => {
                        try {
                          const result = await togglePostLike(post.id);
                          updatePost(post.id, (item) => ({
                            ...item,
                            liked: result.liked,
                            likes: result.likes_count,
                          }));
                        } catch (error) {
                          toast(error.message || "Could not update like.");
                        }
                      }}
                      onSave={async () => {
                        try {
                          const result = await togglePostBookmark(post.id);
                          updatePost(post.id, (item) => ({
                            ...item,
                            saved: result.saved,
                          }));
                        } catch (error) {
                          toast(
                            error.message || "Could not update bookmark.",
                          );
                        }
                      }}
                      onComment={() => setCommentTarget(post.id)}
                      onReport={() => setReportTarget(post.id)}
                      canDelete={post.canDelete}
                      onDelete={() => removePost(post.id)}
                      onShare={() => toast("Post link copied")}
                      onProfile={() => navigate("Profile")}
                    />
                  ))
                ) : (
                  <div className="empty-state">
                    <Bookmark size={28} />
                    <b>Your saved posts live here</b>
                    <p>Tap the bookmark icon on any post to save it.</p>
                    <button onClick={() => navigate("Home")}>
                      Explore feed
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {active === "Profile" && (
            <Profile
              user={{ ...user, ...profileData }}
              posts={posts}
              onEdit={() => setProfileEdit(true)}
              tab={profileTab}
              setTab={setProfileTab}
              onOpenPeople={loadPeopleList}
            />
          )}

          {active === "Settings" && (
            <SettingsPage
              settings={settings}
              setSettings={setSettings}
              theme={theme}
              setTheme={setTheme}
              toast={toast}
            />
          )}
        </div>
      </main>

      {active === "Home" && (
        <button className="mobile-create" onClick={() => setComposer(true)}>
          <Plus size={23} />
        </button>
      )}

      <nav className="mobile-nav">
        {[
          { id: "Home", icon: Home },
          { id: "Explore", icon: Compass },
          { id: "Messages", icon: MessageCircle },
          { id: "Groups", icon: Users },
          { id: "Profile", icon: AvatarNav },
        ].map(({ id, icon: Icon }) => (
          <button
            key={id}
            className={active === id ? "active" : ""}
            onClick={() => navigate(id)}
          >
            <Icon size={20} />
            <small>{id === "Groups" ? "Communities" : id}</small>
          </button>
        ))}
      </nav>

      {composer && (
        <Composer
          user={user}
          communities={joinedCommunities}
          displayName={displayName}
          handle={handle}
          initials={initials}
          onClose={() => setComposer(false)}
          publishing={publishing}
          onPublish={async (data) => {
            setPublishing(true);

            try {
              if (data.files.length) {
                const form = new FormData();

                data.files.forEach((file) => form.append("files", file));
                form.append("text", data.text);
                form.append("location", data.location);
                form.append("hide_like_counts", String(data.hideLikes));
                form.append("hide_comments", String(data.hideComments));
                form.append("audience", data.audienceValue);

                if (data.communityId) {
                  form.append("community", String(data.communityId));
                }

                form.append("tagged_users", JSON.stringify(data.tagPeople));

                const result = await uploadMedia(form);
                await refreshPosts();
                toast(result.message || "Media post uploaded.");
              } else {
                const savedPost = await createPost({
                  text: data.text,
                  location: data.location,
                  hide_like_counts: data.hideLikes,
                  hide_comments: data.hideComments,
                  audience: data.audienceValue,
                  community: data.communityId,
                  tagged_users: data.tagPeople,
                });

                setPosts((current) => [mapPost(savedPost), ...current]);
                toast("Post published.");
              }

              setComposer(false);
            } catch (error) {
              toast(error.message || "Could not publish your post.");
            } finally {
              setPublishing(false);
            }
          }}
          toast={toast}
        />
      )}

      {commentTarget && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setCommentTarget(null)
          }
        >
          <div className="comment-modal">
            <div className="modal-head">
              <b>Comments</b>
              <IconButton
                icon={X}
                label="Close comments"
                onClick={() => setCommentTarget(null)}
              />
            </div>

            <div className="comment-list">
              {posts
                .find((post) => post.id === commentTarget)
                ?.comments.map((comment) => (
                  <div className="comment-item" key={comment.id}>
                    <Avatar
                      initials={
                        comment.user === "You"
                          ? "HS"
                          : comment.user.slice(0, 2).toUpperCase()
                      }
                      tone="blue"
                      size="sm"
                    />
                    <p>
                      <b>{comment.user}</b>
                      {comment.text}
                    </p>

                    {comment.canDelete && (
                      <button
                        className="comment-delete"
                        onClick={async () => {
                          try {
                            await deletePostComment(comment.id);
                            const comments =
                              await getPostComments(commentTarget);

                            updatePost(commentTarget, (post) => ({
                              ...post,
                              comments: comments.map((item) => ({
                                id: item.id,
                                user:
                                  item.author?.username || "Kaksa member",
                                text: item.body,
                                canDelete: item.can_delete,
                              })),
                            }));
                          } catch (error) {
                            toast(
                              error.message || "Could not delete comment.",
                            );
                          }
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                ))}

              {!posts.find((post) => post.id === commentTarget)?.comments
                .length && (
                <p className="muted">
                  No comments yet. Start the conversation.
                </p>
              )}
            </div>

            <div className="comment-compose">
              <input
                autoFocus
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                onKeyDown={(event) =>
                  event.key === "Enter" && addComment(commentTarget)
                }
                placeholder="Write a comment..."
              />
              <button onClick={() => addComment(commentTarget)}>
                <Send size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <ReportDialog
          postId={reportTarget}
          onClose={() => setReportTarget(null)}
          onSubmit={async (reason, details, evidenceUrl) => {
            await reportPost(reportTarget, reason, details, evidenceUrl);
            setReportTarget(null);
            toast("Report submitted.");
          }}
        />
      )}

      {profileEdit && (
        <ProfileEditor
          user={{ ...user, ...(profileData || {}) }}
          displayName={displayName}
          onClose={() => setProfileEdit(false)}
          toast={toast}
          onSaved={(updatedProfile) => {
            setProfileData((current) => ({
              ...current,
              ...updatedProfile,
            }));
          }}
        />
      )}

      {peopleModal && (
        <PeopleListModal
          title={peopleModal}
          people={peopleModalItems}
          loading={peopleModalLoading}
          error={peopleModalError}
          onClose={() => setPeopleModal(null)}
          onFollow={toggleFollow}
        />
      )}

      {notice && (
        <div className="toast">
          <Check size={16} />
          {notice}
        </div>
      )}
    </div>
  );
}

function ArrowUpRightIcon() {
  return <ArrowRight size={15} />;
}

function AvatarNav() {
  return <span className="nav-avatar">HS</span>;
}

function ReportDialog({ postId, onClose, onSubmit }) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();

    if (!details.trim()) {
      setError("Add a brief explanation.");
      return;
    }

    try {
      await onSubmit(reason, details.trim(), evidenceUrl.trim());
    } catch (submitError) {
      setError(submitError.message || "Could not submit report.");
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <form className="comment-modal report-modal" onSubmit={submit}>
        <div className="modal-head">
          <b>Report post</b>
          <IconButton icon={X} label="Close report" onClick={onClose} />
        </div>

        <label>
          <span>Reason</span>
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            <option value="spam">Spam</option>
            <option value="harassment">Harassment or bullying</option>
            <option value="hate">Hate speech</option>
            <option value="violence">Violence or dangerous content</option>
            <option value="nudity">Nudity or sexual content</option>
            <option value="copyright">Copyright infringement</option>
            <option value="ai_generated">Undisclosed AI-generated content</option>
            <option value="false_info">False information</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label>
          <span>Brief explanation</span>
          <textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={1000}
            required
          />
        </label>

        <label>
          <span>Evidence link (optional)</span>
          <input
            type="url"
            value={evidenceUrl}
            onChange={(event) => setEvidenceUrl(event.target.value)}
            placeholder="https://…"
          />
        </label>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <button className="primary-button" type="submit">
          Submit report
        </button>
      </form>
    </div>
  );
}

function PostCard({
  post: p,
  onLike,
  onSave,
  onComment,
  onShare,
  onProfile,
  onReport,
  canDelete,
  onDelete,
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="post-card" id={"post-" + p.id}>
      <div className="post-top">
        <button className="post-author" onClick={onProfile}>
          <Avatar
            initials={
              p.avatar ||
              p.user
                .split(" ")
                .map((x) => x[0])
                .join("")
                .slice(0, 2)
            }
            tone={p.tone || "blue"}
          />

          <span>
            <b>
              {p.user}
              {p.verified && (
                <span className="verified">
                  <Check size={10} />
                </span>
              )}
            </b>

            <small>
              @{p.handle} · {p.time} · <Globe2 size={11} /> {p.scope}
            </small>
          </span>
        </button>

        <IconButton
          icon={MoreHorizontal}
          label="Post options"
          onClick={() => setExpanded((value) => !value)}
        />

        {expanded && (
          <div className="post-menu">
            <button onClick={onSave}>
              {p.saved ? "Remove bookmark" : "Save post"}
            </button>
            <button onClick={onShare}>Copy post link</button>
            <button
              onClick={() => {
                setExpanded(false);
                onReport?.();
              }}
            >
              Report post
            </button>
            {canDelete && (
              <button
                onClick={() => {
                  setExpanded(false);
                  onDelete?.();
                }}
              >
                Delete post
              </button>
            )}
          </div>
        )}
      </div>

      <p className="post-copy">{p.text}</p>

      {p.tags?.length > 0 && (
        <div className="post-tags">
          {p.tags.map((tag) => (
            <button key={tag}>#{tag}</button>
          ))}
        </div>
      )}

      {p.location && (
        <div className="post-location">
          <MapPin size={13} />
          {p.location}
        </div>
      )}

      {p.image && (
        <div className="post-image">
          <img src={p.image} alt="Post attachment" loading="lazy" />
        </div>
      )}

      <div className="post-metrics">
        <span>
          {!p.hideLikes && <>{p.likes.toLocaleString()} reactions</>}
        </span>
        <button onClick={onComment}>
          {p.hideComments ? "Comments hidden" : p.comments.length + " comments"}
        </button>
      </div>

      <div className="post-actions">
        <button className={p.liked ? "reacted" : ""} onClick={onLike}>
          <Heart size={18} fill={p.liked ? "currentColor" : "none"} /> Like
        </button>
        <button onClick={onComment}>
          <MessageCircle size={18} /> Comment
        </button>
        <button onClick={onShare}>
          <Share2 size={18} /> Share
        </button>
        <button className={p.saved ? "saved" : ""} onClick={onSave}>
          <Bookmark size={18} fill={p.saved ? "currentColor" : "none"} />
        </button>
      </div>
    </article>
  );
}

function Composer({
  user,
  communities,
  displayName,
  handle,
  initials,
  onClose,
  onPublish,
  publishing,
  toast,
}) {
  const [text, setText] = useState("");
  const [scope, setScope] = useState("Public");
  const [location, setLocation] = useState("");
  const [tags, setTags] = useState("");
  const [audience, setAudience] = useState("Everyone");
  const [communityId, setCommunityId] = useState("");
  const [hideLikes, setHideLikes] = useState(false);
  const [hideComments, setHideComments] = useState(false);
  const [warning, setWarning] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [files, setFiles] = useState([]);
  const [tagPeople, setTagPeople] = useState("");

  const fileRef = useRef(null);

  const addFiles = (event) => {
    const selected = Array.from(event.target.files || []);

    const next = selected.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video/") ? "video" : "image",
    }));

    setFiles((current) => [...current, ...next].slice(0, 8));
    event.target.value = "";
  };

  const publish = () => {
    if (!text.trim() && !files.length) {
      toast("Add some text or an attachment first");
      return;
    }

    if (schedule && !scheduleAt) {
      toast("Choose a date and time for scheduling");
      return;
    }

    if (schedule) {
      toast(
        "Scheduled publishing is not connected yet. Turn off scheduling to publish now.",
      );
      return;
    }

    if (audience === "Community members" && !communityId) {
      toast("Select a community first.");
      return;
    }

    onPublish({
      user: displayName,
      handle,
      avatar: initials,
      tone: "violet",
      time: schedule ? "Scheduled" : "Just now",
      scope,
      location: location.trim(),
      text: text.trim(),
      files: files.map((item) => item.file),
      tags: tags
        .split(",")
        .map((tag) => tag.trim().replace(/^#/, ""))
        .filter(Boolean),
      image: files.find((file) => file.type === "image")?.url || null,
      attachments: files.map((file) => ({
        name: file.file.name,
        type: file.type,
      })),
      likes: 0,
      comments: [],
      liked: false,
      saved: false,
      hideLikes,
      hideComments,
      audience,
      audienceValue:
        audience === "Followers"
          ? "followers"
          : audience === "Community members"
            ? "community"
            : "public",
      communityId: communityId ? Number(communityId) : null,
      tagPeople: tagPeople
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      warning,
      scheduled: schedule,
      scheduleAt,
    });
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <section className="composer-modal">
        <div className="modal-head">
          <div>
            <b>Create a post</b>
            <small>Share something with your community</small>
          </div>

          <IconButton icon={X} label="Close composer" onClick={onClose} />
        </div>

        <div className="composer-body">
          <div className="composer-user">
            <Avatar initials={initials} tone="violet" />

            <span>
              <b>{displayName}</b>
              <small>@{handle} · Posting to Kaksa</small>
            </span>

            <select value={scope} onChange={(event) => setScope(event.target.value)}>
              <option>Public</option>
            </select>
          </div>

          <textarea
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Share something with Kaksa."
          />

          {files.length > 0 && (
            <div className="attachment-grid">
              {files.map((file, index) => (
                <div key={index} className="attachment-preview">
                  {file.type === "image" ? (
                    <img src={file.url} alt={file.file.name} />
                  ) : (
                    <video src={file.url} controls />
                  )}

                  <button
                    onClick={() => {
                      URL.revokeObjectURL(file.url);
                      setFiles((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      );
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="composer-tools">
            <span>Add to your post</span>

            <div>
              <button onClick={() => fileRef.current?.click()}>
                <ImagePlus size={18} /> Photo/video
              </button>

              <button
                onClick={() =>
                  document.getElementById("post-location")?.focus()
                }
              >
                <MapPin size={18} /> Location
              </button>

              <button
                onClick={() => document.getElementById("post-tags")?.focus()}
              >
                <Tag size={18} /> Hashtags
              </button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              hidden
              onChange={addFiles}
            />
          </div>

          <div className="optional-grid">
            <label>
              <span>
                <MapPin size={15} /> Location
              </span>
              <input
                id="post-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Add a place (optional)"
              />
            </label>

            <label>
              <span>
                <Hash size={15} /> Hashtags
              </span>
              <input
                id="post-tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="design, photography, books"
              />
            </label>

            <label>
              <span>
                <AtSign size={15} /> Tag people
              </span>
              <input
                value={tagPeople}
                onChange={(event) => setTagPeople(event.target.value)}
                placeholder="Names, separated by commas"
              />
            </label>

            <label>
              <span>
                <Globe2 size={15} /> Audience
              </span>
              <select
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
              >
                <option>Everyone</option>
                <option>Followers</option>
                <option>Community members</option>
                <option>Public</option>
              </select>
            </label>

            {audience === "Community members" && (
              <label>
                <span>Community</span>
                <select
                  value={communityId}
                  onChange={(event) => setCommunityId(event.target.value)}
                  required
                >
                  <option value="">Select a community</option>
                  {communities.map((community) => (
                    <option key={community.id} value={community.id}>
                      {community.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <details className="advanced-options">
            <summary>
              <Settings size={15} /> Optional post settings{" "}
              <ChevronDown size={15} />
            </summary>

            <div className="settings-options">
              <label className="check-option">
                <input
                  type="checkbox"
                  checked={hideLikes}
                  onChange={(event) => setHideLikes(event.target.checked)}
                />
                Hide like count
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={hideComments}
                  onChange={(event) => setHideComments(event.target.checked)}
                />
                Turn off comments
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={warning}
                  onChange={(event) => setWarning(event.target.checked)}
                />
                Add content warning
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={schedule}
                  onChange={(event) => setSchedule(event.target.checked)}
                />
                Schedule this post
              </label>

              {schedule && (
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(event) => setScheduleAt(event.target.value)}
                />
              )}
            </div>
          </details>
        </div>

        <div className="composer-footer">
          <small>
            <Shield size={13} /> Your audience is always visible before
            publishing.
          </small>

          <button
            className="primary-button"
            onClick={publish}
            disabled={publishing}
          >
            {schedule ? <CalendarClock size={17} /> : <Send size={17} />}
            {publishing
              ? "Publishing…"
              : schedule
                ? "Schedule post"
                : "Publish post"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Explore({
  posts,
  people,
  query,
  setQuery,
  period,
  setPeriod,
  onFollow,
  onPost,
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIND YOUR PEOPLE</div>
          <h1>Explore Kaksa</h1>
          <p>Discover people, ideas and communities worth following.</p>
        </div>
      </div>

      <div className="explore-search">
        <Search size={20} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search people, topics or communities..."
        />
        <button onClick={() => setQuery("")}>Clear</button>
      </div>

      <div className="explore-periods">
        {[
          ["today", "Today"],
          ["week", "Last 7 days"],
          ["month", "Last 30 days"],
          ["year", "Last year"],
          ["all", "All time"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={period === value ? "active" : ""}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="explore-people">
        <h2>Accounts</h2>

        {people?.length ? (
          people.map((person) => (
            <div className="person-row" key={person.id}>
              {person.profile_picture ? (
                <img
                  className="explore-avatar"
                  src={person.profile_picture}
                  alt=""
                />
              ) : (
                <Avatar
                  initials={person.username.slice(0, 2).toUpperCase()}
                  tone="violet"
                />
              )}

              <span>
                <b>{person.username}</b>
                <small>{person.bio || "Kaksa member"}</small>
              </span>

              <button
                className={
                  person.is_following
                    ? "follow-button following"
                    : "follow-button"
                }
                onClick={() => onFollow(person)}
              >
                {person.is_following ? "Following" : "Follow"}
              </button>
            </div>
          ))
        ) : (
          <p className="muted">No accounts found.</p>
        )}
      </section>

      <section className="explore-posts">
        <h2>Posts</h2>

        {posts.length ? (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onLike={() => {}}
              onSave={() => {}}
              onComment={() => {}}
              onShare={() => {}}
              onProfile={onPost}
            />
          ))
        ) : (
          <p className="muted">No posts found for this period.</p>
        )}
      </section>
    </>
  );
}

function Groups({
  communities,
  loading,
  error,
  search,
  setSearch,
  onCreate,
  onMembership,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const submitCommunity = async (event) => {
    event.preventDefault();

    if (!name.trim()) return;

    await onCreate({
      name: name.trim(),
      description: description.trim(),
    });

    setName("");
    setDescription("");
    setShowCreate(false);
  };

  const joined = communities.filter((community) => community.joined);
  const discover = communities.filter((community) => !community.joined);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIND YOUR PEOPLE</div>
          <h1>Communities</h1>
          <p>Discover communities, join the conversation, or start your own.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => setShowCreate((value) => !value)}
        >
          <Plus size={17} /> Create community
        </button>
      </div>

      <div className="explore-search">
        <Search size={20} />
        <input
          id="community-search-id"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by community name or ID"
          aria-label="Search communities by name or ID"
        />
        {search && <button onClick={() => setSearch("")}>Clear</button>}
      </div>

      {showCreate && (
        <form className="rail-card" onSubmit={submitCommunity}>
          <h3>Create a community</h3>

          <label>
            Community name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
            />
          </label>

          <label>
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
            />
          </label>

          <button className="primary-button" type="submit">
            Create
          </button>
        </form>
      )}

      {loading && <div className="empty-state">Finding communities…</div>}
      {error && <div className="empty-state" role="alert">{error}</div>}

      {!loading && !error && joined.length > 0 && (
        <>
          <div className="community-section-heading">
            <h2>Your communities</h2>
            <span>{joined.length} joined</span>
          </div>

          <div className="community-grid">
            {joined.map((community) => (
              <CommunityCard
                key={community.id}
                community={community}
                onMembership={onMembership}
              />
            ))}
          </div>
        </>
      )}

      {!loading && !error && (
        <>
          <div className="community-section-heading">
            <h2>Discover communities</h2>
            <span>{discover.length} available</span>
          </div>

          <div className="community-grid">
            {discover.map((community) => (
              <CommunityCard
                key={community.id}
                community={community}
                onMembership={onMembership}
              />
            ))}
          </div>

          {communities.length === 0 && (
            <div className="empty-state">
              <Users size={26} />
              <b>{search ? "No communities found" : "No communities yet"}</b>
              <p>
                {search
                  ? "Try another name or community ID."
                  : "Create the first community and invite people in."}
              </p>
            </div>
          )}
        </>
      )}
    </>
  );
}

function CommunityCard({ community, onMembership }) {
  return (
    <article className="rail-card">
      <div className="rail-title">
        <b>{community.name}</b>
        <span>#{community.id}</span>
      </div>

      <p>
        {community.description ||
          "A space for people with shared interests."}
      </p>

      <small>
        {community.member_count}{" "}
        {community.member_count === 1 ? "member" : "members"} · by @
        {community.creator}
      </small>

      <button
        className={community.joined ? "outline-button" : "primary-button"}
        onClick={() => onMembership(community)}
      >
        {community.joined ? "Leave community" : "Join community"}
      </button>
    </article>
  );
}

function Profile({ user, posts, onEdit, tab, setTab, onOpenPeople }) {
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Kaksa member";

  const handle = user?.username || "member";

  const initials = name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <div className="profile-cover">
        <div className="cover-orbit one" />
        <div className="cover-orbit two" />
      </div>

      <div className="profile-header">
        {user?.profile_picture ? (
          <img
            className="profile-picture"
            src={user.profile_picture}
            alt={`${name}'s profile`}
          />
        ) : (
          <Avatar initials={initials} tone="violet" size="xl" />
        )}

        <button className="outline-button" onClick={onEdit}>
          <Settings size={15} /> Edit profile
        </button>
      </div>

      <div className="profile-info">
        <h1>{name}</h1>
        <p className="handle">@{handle}</p>

        <p>{user?.bio || "Welcome to your Kaksa profile."}</p>

        <div className="profile-meta">
          {user?.location && (
            <span>
              <MapPin size={15} /> {user.location}
            </span>
          )}

          {user?.website && (
            <span>
              <Link2 size={15} />
              <a href={user.website} target="_blank" rel="noreferrer">
                {user.website}
              </a>
            </span>
          )}

          {!user?.location && !user?.website && (
            <span>
              <Shield size={15} /> Account details from Kaksa
            </span>
          )}
        </div>

        <div className="profile-counts">
          <button type="button" onClick={() => onOpenPeople("Following")}>
            <b>{user?.following_count ?? 0}</b>
            <small>Following</small>
          </button>

          <button type="button" onClick={() => onOpenPeople("Followers")}>
            <b>{user?.followers_count ?? 0}</b>
            <small>Followers</small>
          </button>

          <div>
            <b>{posts.length}</b>
            <small>Posts</small>
          </div>
        </div>
      </div>

      <div className="profile-tabs">
        {["Posts", "Replies", "Media", "Likes"].map((item) => (
          <button
            className={tab === item ? "active" : ""}
            key={item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="narrow-feed">
        {posts.length > 0 ? (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onLike={() => {}}
              onSave={() => {}}
              onComment={() => {}}
              onShare={() => {}}
              onProfile={() => {}}
            />
          ))
        ) : (
          <div className="empty-state">
            <Sparkles size={25} />
            <b>No posts yet</b>
            <p>
              Your posts will appear here when you start sharing with your
              community.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function PeopleListModal({
  title,
  people,
  loading,
  error,
  onClose,
  onFollow,
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <section className="comment-modal people-modal">
        <div className="modal-head">
          <b>{title}</b>
          <IconButton icon={X} label="Close list" onClick={onClose} />
        </div>

        <div className="people-list">
          {loading && <p className="muted">Loading {title.toLowerCase()}…</p>}

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && people.length === 0 && (
            <p className="muted">
              {title === "Followers"
                ? "Nobody follows this account yet."
                : "This account is not following anyone yet."}
            </p>
          )}

          {!loading &&
            !error &&
            people.map((person) => (
              <div className="person-row" key={person.id}>
                {person.profile_picture ? (
                  <img
                    className="explore-avatar"
                    src={person.profile_picture}
                    alt=""
                  />
                ) : (
                  <Avatar
                    initials={(person.username || "?")
                      .slice(0, 2)
                      .toUpperCase()}
                    tone="violet"
                  />
                )}

                <span>
                  <b>{person.username}</b>
                  <small>
                    {[person.first_name, person.last_name]
                      .filter(Boolean)
                      .join(" ") || person.bio || "Kaksa member"}
                  </small>
                </span>

                <button
                  className={
                    person.is_following
                      ? "follow-button following"
                      : "follow-button"
                  }
                  onClick={() => onFollow(person)}
                >
                  {person.is_following ? "Following" : "Follow"}
                </button>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

function SettingsPage({ settings, setSettings, theme, setTheme, toast }) {
  const toggle = (key) =>
    setSettings((current) => ({
      ...current,
      [key]: !current[key],
    }));

  function SettingToggle({ title, detail, value, onChange }) {
    return (
      <div className="setting-toggle">
        <span>
          <b>{title}</b>
          <small>{detail}</small>
        </span>

        <button
          role="switch"
          aria-checked={value}
          className={value ? "switch on" : "switch"}
          onClick={onChange}
        >
          <i />
        </button>
      </div>
    );
  }

  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">YOUR PREFERENCES</div>
        <h1>Settings</h1>
        <p>Manage your Kaksa experience and privacy.</p>
      </div>

      <div className="rail-card">
        <h3>Appearance</h3>
        <div className="setting-toggle">
          <span>
            <b>Dark mode</b>
            <small>Choose your preferred appearance.</small>
          </span>

          <button
            role="switch"
            aria-checked={theme === "dark"}
            className={theme === "dark" ? "switch on" : "switch"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <i />
          </button>
        </div>
      </div>

      <div className="rail-card text-size-setting">
        <h3>Text and interface size</h3>
        <p>Increase the overall interface size so text, buttons and panels are easier to read.</p>
        <div className="text-size-controls">
          <input
            aria-label="Interface size percentage"
            type="range"
            min="85"
            max="150"
            step="5"
            value={Number(settings.textScale) || 110}
            onChange={(event) => setSettings((current) => ({ ...current, textScale: Number(event.target.value) }))}
          />
          <input
            aria-label="Enter interface size percentage"
            type="number"
            min="85"
            max="150"
            step="5"
            value={Number(settings.textScale) || 110}
            onChange={(event) => {
              const value = Math.max(85, Math.min(150, Number(event.target.value) || 100));
              setSettings((current) => ({ ...current, textScale: value }));
            }}
          />
        </div>
        <div className="text-size-preview">Current size: <b>{Number(settings.textScale) || 110}%</b> — Preview text and buttons.</div>
        <button className="outline-button" onClick={() => setSettings((current) => ({ ...current, textScale: 110 }))}>Reset size</button>
      </div>

      <div className="rail-card">
        <h3>Privacy and account</h3>

        <SettingToggle
          title="Private account"
          detail="Limit who can see your profile and posts."
          value={settings.private}
          onChange={async () => {
            const previous = settings.private;
            const next = !previous;
            setSettings((current) => ({ ...current, private: next }));

            try {
              const updated = await updateProfile({ is_private: next });
              setProfileData((current) => ({ ...current, ...updated }));
              toast(next ? "Private account enabled." : "Private account disabled.");
            } catch (error) {
              setSettings((current) => ({ ...current, private: previous }));
              toast(error.message || "Could not update account privacy.");
            }
          }}
        />

        <SettingToggle
          title="Online status"
          detail="Allow other members to see when you are active."
          value={settings.online}
          onChange={() => toggle("online")}
        />

        <SettingToggle
          title="Personalized experience"
          detail="Allow Kaksa to personalize your feed."
          value={settings.personalized}
          onChange={() => toggle("personalized")}
        />

        <SettingToggle
          title="Compact layout"
          detail="Use a more compact interface."
          value={settings.compact}
          onChange={() => toggle("compact")}
        />
      </div>

      <div className="rail-card">
        <h3>Account security</h3>
        <p>
          Your account authentication is managed by Kaksa. Additional security
          controls will be available when the security API is implemented.
        </p>

        <button
          className="outline-button"
          onClick={() =>
            toast("Account security management is not connected yet.")
          }
        >
          <Shield size={15} /> Security information
        </button>
      </div>
    </div>
  );
}

function ProfileEditor({
  user,
  displayName,
  onClose,
  toast,
  onSaved,
}) {
  const [name, setName] = useState(displayName || user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [location, setLocation] = useState(user?.location || "");
  const [website, setWebsite] = useState(user?.website || "");
  const [saving, setSaving] = useState(false);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <div className="comment-modal editor-modal">
        <div className="modal-head">
          <b>Edit profile</b>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>

        <label>
          Display name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={150}
          />
        </label>

        <label>
          Bio
          <textarea
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={500}
            placeholder="Tell people about yourself."
          />
        </label>

        <label>
          Location
          <input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Your location"
          />
        </label>

        <label>
          Website
          <input
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            placeholder="https://example.com"
          />
        </label>

        <button
          className="primary-button"
          disabled={saving}
          onClick={async () => {
            try {
              setSaving(true);

              const parts = name.trim().split(/\s+/);

              const updated = await updateProfile({
                first_name: parts.shift() || "",
                last_name: parts.join(" "),
                bio: bio.trim(),
                is_private: Boolean(user?.is_private),
              });

              onSaved?.(updated);
              toast("Profile updated.");
              onClose();
            } catch (error) {
              toast(error.message || "Could not update profile.");
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

// dont remove this... never remove this
export default App;