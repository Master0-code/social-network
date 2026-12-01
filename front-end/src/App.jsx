import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  createCommunity,
  createPost,
  getCommunities,
  getHomeFeed,
  joinCommunity,
  leaveCommunity,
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

const people = [];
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
    "Orbit member";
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
  const [selectedChat, setSelectedChat] = useState(1);
  const [chatText, setChatText] = useState("");
  const [chatHistory, setChatHistory] = useState({});
  const [followed, setFollowed] = useState([]);
  const [commentTarget, setCommentTarget] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [settings, setSettings] = useState(() =>
    readStore("orbit-settings", {
      private: false,
      online: true,
      personalized: true,
      compact: false,
    }),
  );
  
  const [profileEdit, setProfileEdit] = useState(false);

  const mapPost = (post) => ({
    ...post,
    user: post.author?.username || "Orbit member",
    handle: post.author?.username || "member",
    text: post.text || "",
    time: new Date(post.created_at).toLocaleString(),
    scope: "Public",
    tags: post.tagged_users || [],
    likes: 0,
    comments: [],
    liked: false,
    saved: false,
    hideLikes: post.hide_like_counts,
    hideComments: post.hide_comments,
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

  useEffect(() => { refreshPosts(); }, []);

  useEffect(() => {
    if (active !== "Groups") return;
    let cancelled = false;
    setCommunitiesLoading(true);
    setCommunityError("");
    getCommunities(communitySearch)
      .then((items) => { if (!cancelled) setCommunities(items); })
      .catch((error) => { if (!cancelled) setCommunityError(error.message || "Could not load communities."); })
      .finally(() => { if (!cancelled) setCommunitiesLoading(false); });
    return () => { cancelled = true; };
  }, [active, communitySearch]);

  const handleCreateCommunity = async (community) => {
    try {
      const created = await createCommunity(community);
      setCommunities((items) => [created, ...items]);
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
      setCommunities((items) => items.map((item) => item.id === community.id ? result.community : item));
    } catch (error) {
      toast(error.message || "Could not update membership.");
    }
  };
  
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("orbit-theme", JSON.stringify(theme));
  }, [theme]);
  useEffect(() => {
    localStorage.setItem("orbit-settings", JSON.stringify(settings));
  }, [settings]);
  const toast = (s) => {
    setNotice(s);
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => setNotice(""), 2600);
  };
  const updatePost = (id, fn) =>
    setPosts((p) => p.map((x) => (x.id === id ? fn(x) : x)));
  const filteredPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          (active === "Bookmarks" ? p.saved : true) &&
          (!query ||
            [p.user, p.handle, p.text, ...p.tags]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (filter === "For you" || p.scope === "Public"),
      ),
    [posts, active, query, filter],
  );
  const activeChat = messages.find((m) => m.id === selectedChat) || {
    id: 0,
    name: "No conversations yet",
    avatar: "",
    tone: "violet",
  };
  const chatItems = chatHistory[selectedChat] || [];
  const toggleFollow = (name) =>
    setFollowed((a) =>
      a.includes(name) ? a.filter((n) => n !== name) : [...a, name],
    );
  const addComment = (id) => {
    if (!commentText.trim()) return;
    updatePost(id, (p) => ({
      ...p,
      comments: [
        ...p.comments,
        { id: Date.now(), user: "You", text: commentText.trim() },
      ],
    }));
    setCommentText("");
    setCommentTarget(null);
    toast("Comment added");
  };
  const sendMessage = () => {
    if (!chatText.trim()) return;
    toast("Messaging API is not implemented on the backend yet.");
    setChatText("");
  };
  const titleMap = {
    Home: "Your orbit",
    Explore: "Explore",
    Messages: "Messages",
    Groups: "Communities",
    Bookmarks: "Saved posts",
    Profile: "Your profile",
    Settings: "Settings",
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("Home")}>
          <span className="brand-mark">
            <span />
          </span>
          <span>
            orbit<span className="brand-dot">.</span>
          </span>
        </button>
        <button className="workspace-switch">
          <span className="workspace-icon">
            <Users size={17} />
          </span>
          <span>
            <b>Orbit</b>
            <small>Your social network</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="side-label">MENU</div>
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
        <div className="side-label community-label">
          YOUR SPACE{" "}
          <button
            onClick={() =>
              navigate("Groups")
            }
          >
            <Plus size={15} />
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-orb">
              <Sparkles size={16} />
            </div>
            <b>Make your space</b>
            <p>Build a community around what matters.</p>
            <button onClick={() => navigate("Groups")}>
              Explore communities <ArrowRight size={14} />
            </button>
          </div>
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
            orbit<span className="brand-dot">.</span>
          </div>
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={14} />
            <b>{titleMap[active] || active}</b>
          </div>
          <div className="top-actions">
            <label className="search-box">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Orbit"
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
                onClick={() => setNotifications((v) => !v)}
              />
              {notifications && (
                <div className="notification-pop">
                  <div className="pop-head">
                    <b>Notifications</b>
                    <button onClick={() => setNotifications(false)}>
                      <X size={15} />
                    </button>
                  </div>
                  <p className="muted">No notifications yet.</p>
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
                    <span className="live-dot" /> YOUR ORBIT
                  </div>
                  <h1>
                    Good afternoon, {displayName}
                    <span className="wave">✳</span>
                  </h1>
                  <p>Share updates and see what your community is posting.</p>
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
                  <div className="story-strip">
                    <div className="story-heading">
                      <b>Your communities</b>
                      <button onClick={() => navigate("Groups")}>
                        View all <ArrowRight size={14} />
                      </button>
                    </div>
                    <div className="stories">
                      <button
                        className="story add-story"
                        onClick={() => setComposer(true)}
                      >
                        <span className="story-ring">
                          <Plus size={20} />
                        </span>
                        <span>Your story</span>
                      </button>
                      {people.map((p) => (
                        <button
                          className="story"
                          key={p.handle}
                          onClick={() =>
                            toast(
                              p.name + "’s story is not available in this demo",
                            )
                          }
                        >
                          <span className="story-ring">
                            <Avatar initials={p.avatar} tone={p.tone} />
                          </span>
                          <span>{p.name.split(" ")[0]}</span>
                        </button>
                      ))}
                      <button
                        className="story"
                        onClick={() => navigate("Groups")}
                      >
                        <span className="story-ring">
                          <span className="story-more">+8</span>
                        </span>
                        <span>More</span>
                      </button>
                    </div>
                  </div>
                  <div className="feed-toolbar">
                    <div className="feed-tabs">
                      {["For you", "Public"].map((x) => (
                        <button
                          key={x}
                          className={filter === x ? "active" : ""}
                          onClick={() => setFilter(x)}
                        >
                          {x}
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
                  {postError && <div className="auth-error" role="alert">{postError} <button onClick={refreshPosts}>Retry</button></div>}
                  {postsLoading ? <div className="empty-state">Loading posts…</div> : null}
                  {filteredPosts.length ? (
                    filteredPosts.map((p) => (
                      <PostCard
                        key={p.id}
                        post={p}
                        onLike={() =>
                          updatePost(p.id, (x) => ({
                            ...x,
                            liked: !x.liked,
                            likes: x.likes + (x.liked ? -1 : 1),
                          }))
                        }
                        onSave={() =>
                          updatePost(p.id, (x) => ({ ...x, saved: !x.saved }))
                        }
                        onComment={() => setCommentTarget(p.id)}
                        onShare={() => {
                          navigator.clipboard?.writeText(
                            location.origin + "/#post-" + p.id,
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
                    <h3>You’re not in a community yet.</h3>
                    <p>Create a community or find one to join and build your orbit.</p>
                    <button
                      className="rail-link"
                      onClick={() => navigate("Groups")}
                    >
                      Explore communities <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="rail-card">
                    <div className="rail-title">
                      <b>People you may know</b>
                      <button onClick={() => navigate("Explore")}>
                        See all
                      </button>
                    </div>
                    {people.map((p) => (
                      <div className="person-row" key={p.handle}>
                        <Avatar initials={p.avatar} tone={p.tone} />
                        <span>
                          <b>{p.name}</b>
                          <small>{p.detail}</small>
                        </span>
                        <button
                          className={
                            followed.includes(p.handle)
                              ? "follow-button following"
                              : "follow-button"
                          }
                          onClick={() => toggleFollow(p.handle)}
                        >
                          {followed.includes(p.handle) ? (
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
                      <b>Trending in your orbit</b>
                      <Zap size={16} />
                    </div>
                    <p className="trending-empty">
                      Trending topics from the Orbit community will appear here.
                    </p>
                  </div>
                  <footer className="rail-footer">
                    About · Guidelines · Privacy · Terms
                    <br />© 2026 Orbit Network
                  </footer>
                </aside>
              </div>
            </>
          )}
          {active === "Explore" && (
            <Explore
              posts={posts}
              query={query}
              setQuery={setQuery}
              onPost={() => navigate("Home")}
              onFollow={toggleFollow}
              followed={followed}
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
                onClick={() =>
                  toast("Start a conversation after connecting your account")
                }
              >
                <Plus size={17} /> New message
              </button>
              <div className="messages-layout">
                <div className="chat-list">
                  <div className="chat-search">
                    <Search size={16} />
                    <input placeholder="Find a conversation" />
                  </div>
                  {messages.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedChat(m.id)}
                      className={
                        selectedChat === m.id
                          ? "chat-preview active"
                          : "chat-preview"
                      }
                    >
                      <Avatar initials={m.avatar} tone={m.tone} online />
                      <span>
                        <b>{m.name}</b>
                        <small>{m.last}</small>
                      </span>
                      <time>{m.time}</time>
                      {m.unread > 0 && <i>{m.unread}</i>}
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
                    {chatItems.map((m, i) => (
                      <div
                        className={
                          m.from === "me" ? "message-line mine" : "message-line"
                        }
                        key={i}
                      >
                        <p>
                          {m.text}
                          <small>
                            {m.time}{" "}
                            {m.from === "me" && <CheckCheck size={12} />}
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
                      onChange={(e) => setChatText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                      placeholder="Write a message..."
                    />
                    <IconButton
                      icon={Smile}
                      label="Add emoji"
                      onClick={() => setChatText((t) => t + " 🙂")}
                    />
                    <button className="send-button" onClick={sendMessage}>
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
                  filteredPosts.map((p) => (
                    <PostCard
                      key={p.id}
                      post={p}
                      onLike={() =>
                        updatePost(p.id, (x) => ({
                          ...x,
                          liked: !x.liked,
                          likes: x.likes + (x.liked ? -1 : 1),
                        }))
                      }
                      onSave={() =>
                        updatePost(p.id, (x) => ({ ...x, saved: !x.saved }))
                      }
                      onComment={() => setCommentTarget(p.id)}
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
              user={user}
              posts={posts}
              onEdit={() => setProfileEdit(true)}
              tab={profileTab}
              setTab={setProfileTab}
              onPost={() => navigate("Home")}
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
          const result = await uploadMedia(form);
          await refreshPosts();
          toast(result.message || "Media post uploaded.");
        } else {
          const savedPost = await createPost({
            text: data.text,
            location: data.location,
            hide_like_counts: data.hideLikes,
            hide_comments: data.hideComments,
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
          onMouseDown={(e) =>
            e.target === e.currentTarget && setCommentTarget(null)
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
                .find((p) => p.id === commentTarget)
                ?.comments.map((c) => (
                  <div className="comment-item" key={c.id}>
                    <Avatar
                      initials={
                        c.user === "You"
                          ? "HS"
                          : c.user.slice(0, 2).toUpperCase()
                      }
                      tone="blue"
                      size="sm"
                    />
                    <p>
                      <b>{c.user}</b>
                      {c.text}
                    </p>
                  </div>
                ))}
              {!posts.find((p) => p.id === commentTarget)?.comments.length && (
                <p className="muted">
                  No comments yet. Start the conversation.
                </p>
              )}
            </div>
            <div className="comment-compose">
              <input
                autoFocus
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && addComment(commentTarget)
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

      {profileEdit && (
  <ProfileEditor
    user={user}
    displayName={displayName}
    onClose={() => setProfileEdit(false)}
    toast={toast}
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
function PostCard({ post: p, onLike, onSave, onComment, onShare, onProfile }) {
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
          onClick={() => setExpanded((v) => !v)}
        />
        {expanded && (
          <div className="post-menu">
            <button onClick={onSave}>
              {p.saved ? "Remove bookmark" : "Save post"}
            </button>
            <button onClick={onShare}>Copy post link</button>
            <button onClick={() => setExpanded(false)}>Report post</button>
          </div>
        )}
      </div>
      <p className="post-copy">{p.text}</p>
      {p.tags?.length > 0 && (
        <div className="post-tags">
          {p.tags.map((t) => (
            <button key={t}>#{t}</button>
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
        <span>{!p.hideLikes && <>{p.likes.toLocaleString()} reactions</>}</span>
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
  const [hideLikes, setHideLikes] = useState(false);
  const [hideComments, setHideComments] = useState(false);
  const [warning, setWarning] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [files, setFiles] = useState([]);
  const [tagPeople, setTagPeople] = useState("");

  const fileRef = useRef(null);

  const addFiles = (e) => {
    const selected = Array.from(e.target.files || []);

    const next = selected.map((f) => ({
      file: f,
      url: URL.createObjectURL(f),
      type: f.type.startsWith("video/") ? "video" : "image",
    }));

    setFiles((current) => [...current, ...next].slice(0, 8));
    e.target.value = "";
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
      toast("Scheduled publishing is not connected yet. Turn off scheduling to publish now.");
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
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean),
      image: files.find((f) => f.type === "image")?.url || null,
      attachments: files.map((f) => ({
        name: f.file.name,
        type: f.type,
      })),
      likes: 0,
      comments: [],
      liked: false,
      saved: false,
      hideLikes,
      hideComments,
      audience,
      tagPeople: tagPeople
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      warning,
      scheduled: schedule,
      scheduleAt,
    });
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="composer-modal">
        <div className="modal-head">
          <div>
            <b>Create a post</b>
            <small>Share something with your orbit</small>
          </div>

          <IconButton icon={X} label="Close composer" onClick={onClose} />
        </div>

        <div className="composer-body">
          <div className="composer-user">
            <Avatar initials={initials} tone="violet" />

            <span>
              <b>{displayName}</b>
              <small>@{handle} · Posting to your orbit</small>
            </span>

            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option>Public</option>
            </select>
          </div>

          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your vision with your Orbit."
          />

          {files.length > 0 && (
            <div className="attachment-grid">
              {files.map((f, i) => (
                <div key={i} className="attachment-preview">
                  {f.type === "image" ? (
                    <img src={f.url} alt={f.file.name} />
                  ) : (
                    <video src={f.url} controls />
                  )}

                  <button
                    onClick={() => {
                      URL.revokeObjectURL(f.url);
                      setFiles((current) =>
                        current.filter((_, j) => j !== i),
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
                onClick={() =>
                  document.getElementById("post-tags")?.focus()
                }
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
                onChange={(e) => setLocation(e.target.value)}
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
                onChange={(e) => setTags(e.target.value)}
                placeholder="design, photography, books"
              />
            </label>

            <label>
              <span>
                <AtSign size={15} /> Tag people
              </span>

              <input
                value={tagPeople}
                onChange={(e) => setTagPeople(e.target.value)}
                placeholder="Names, separated by commas"
              />
            </label>

            <label>
              <span>
                <Globe2 size={15} /> Audience
              </span>

              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              >
                <option>Everyone</option>
                <option>Followers</option>
                <option>Community members</option>
                <option>Only me</option>
              </select>
            </label>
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
                  onChange={(e) => setHideLikes(e.target.checked)}
                />
                Hide like count
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={hideComments}
                  onChange={(e) => setHideComments(e.target.checked)}
                />
                Turn off comments
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={warning}
                  onChange={(e) => setWarning(e.target.checked)}
                />
                Add content warning
              </label>

              <label className="check-option">
                <input
                  type="checkbox"
                  checked={schedule}
                  onChange={(e) => setSchedule(e.target.checked)}
                />
                Schedule this post
              </label>

              {schedule && (
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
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

          <button className="primary-button" onClick={publish} disabled={publishing}>
            {schedule ? (
              <CalendarClock size={17} />
            ) : (
              <Send size={17} />
            )}
            {publishing ? "Publishing…" : schedule ? "Schedule post" : "Publish post"}
          </button>
        </div>
      </section>
    </div>
  );
}
function Explore({ posts, query, setQuery, onPost }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIND YOUR PEOPLE</div>
          <h1>Explore your orbit</h1>
          <p>Discover people, ideas and communities worth following.</p>
        </div>
      </div>
      <div className="explore-search">
        <Search size={20} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people, topics or communities..."
        />
        <button onClick={() => setQuery("")}>Clear</button>
      </div>
      <div className="empty-state">
        <Compass size={26} />
        <b>Explore is waiting for community data</b>
        <p>
          Community discovery will appear when its backend API is implemented.
        </p>
      </div>
    </>
  );
}
function Groups({ communities, loading, error, search, setSearch, onCreate, onMembership }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const submitCommunity = async (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate({ name: name.trim(), description: description.trim() });
    setName("");
    setDescription("");
    setShowCreate(false);
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIND YOUR PEOPLE</div>
          <h1>Communities</h1>
          <p>Discover communities, join the conversation, or start your own.</p>
        </div>
        <button className="primary-button" onClick={() => setShowCreate((value) => !value)}>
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
          <label>Community name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
          <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} /></label>
          <button className="primary-button" type="submit">Create</button>
        </form>
      )}
      <div className="community-grid">
        {loading ? <div className="empty-state">Finding communities…</div> : null}
        {error ? <div className="empty-state" role="alert">{error}</div> : null}
        {!loading && !error && communities.map((community) => (
          <article className="rail-card" key={community.id}>
            <div className="rail-title"><b>{community.name}</b><span>#{community.id}</span></div>
            <p>{community.description || "A space for people with shared interests."}</p>
            <small>{community.member_count} {community.member_count === 1 ? "member" : "members"} · by @{community.creator}</small>
            <button className={community.joined ? "outline-button" : "primary-button"} onClick={() => onMembership(community)}>
              {community.joined ? "Leave community" : "Join community"}
            </button>
          </article>
        ))}
        {!loading && !error && communities.length === 0 && (
          <div className="empty-state">
            <Users size={26} />
            <b>{search ? "No communities found" : "No communities yet"}</b>
            <p>{search ? "Try another name or community ID." : "Create the first community and invite people in."}</p>
          </div>
        )}
      </div>
    </>
  );
}
function Profile({ user, posts, onEdit, tab, setTab }) {
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Orbit member";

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
        <Avatar initials={initials} tone="violet" size="xl" />

        <button className="outline-button" onClick={onEdit}>
          <Settings size={15} /> Edit profile
        </button>
      </div>

      <div className="profile-info">
        <h1>{name}</h1>
        <p className="handle">@{handle}</p>

        <p>{user?.bio || "Welcome to your Orbit profile."}</p>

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
              <Shield size={15} /> Account details from Orbit
            </span>
          )}
        </div>

        <div className="profile-counts">
          <b>
            0 <small>Following</small>
          </b>

          <b>
            0 <small>Followers</small>
          </b>

          <b>
            {posts.length} <small>Posts</small>
          </b>
        </div>
      </div>

      <div className="profile-tabs">
        {["Posts", "Replies", "Media", "Likes"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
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
              orbit.
            </p>
          </div>
        )}
      </div>
    </>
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
        <p>Manage your Orbit experience and privacy.</p>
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

      <div className="rail-card">
        <h3>Privacy and account</h3>
        <SettingToggle
          title="Private account"
          detail="Limit who can see your profile and posts."
          value={settings.private}
          onChange={() => toggle("private")}
        />
        <SettingToggle
          title="Online status"
          detail="Allow other members to see when you are active."
          value={settings.online}
          onChange={() => toggle("online")}
        />
        <SettingToggle
          title="Personalized experience"
          detail="Allow Orbit to personalize your feed."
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
          Your account authentication is managed by Orbit. Additional
          security controls will be available when the security API is
          implemented.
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

function ProfileEditor({ user, displayName, onClose, toast }) {
  const [name, setName] = useState(displayName || user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [location, setLocation] = useState(user?.location || "");
  const [website, setWebsite] = useState(user?.website || "");

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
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
            onChange={(e) => setName(e.target.value)}
            maxLength={150}
          />
        </label>

        <label>
          Bio
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            placeholder="Tell people about yourself."
          />
        </label>

        <label>
          Location
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Your location"
          />
        </label>

        <label>
          Website
          <input
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://example.com"
          />
        </label>

        <button
          className="primary-button"
          onClick={() => {
            toast(
              "Profile changes are not saved yet. Backend profile API is required."
            );
          }}
        >
          Save changes
        </button>
      </div>
    </div>
  );
}

// dont remove this... never remove this
export default App;
