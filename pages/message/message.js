// pages/message/message.js
const AV = require('../../libs/av-core-min.js');

Page({
  data: {
    user: null,
    profile: null,
    myPosts: [],
    loadingPosts: false,
    currentTab: 'posts' // posts, likes, favorites
  },

  async onLoad() {
    console.log('消息页面加载');
    await this.loadUserInfo();
    await this.loadMyPosts();
  },

  onShow() {
    // 检查是否需要刷新
    if (wx.getStorageSync('needRefreshMessage')) {
      wx.removeStorageSync('needRefreshMessage');
      this.loadMyPosts();
    }
  },

  // 加载用户信息
  async loadUserInfo() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        wx.showToast({ title: '请先登录', icon: 'none' });
        return;
      }

      this.setData({ user: currentUser });

      // 加载用户档案
      const profileQuery = new AV.Query('UserProfile');
      profileQuery.equalTo('user', currentUser);
      const profile = await profileQuery.first();

      if (profile) {
        this.setData({ profile: profile });
      }
    } catch (e) {
      console.error('加载用户信息失败:', e);
    }
  },

  // 加载我的帖子
  async loadMyPosts() {
    this.setData({ loadingPosts: true });
    
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 先获取UserProfile
      const profileQuery = new AV.Query('UserProfile');
      profileQuery.equalTo('user', currentUser);
      const userProfile = await profileQuery.first();

      if (!userProfile) {
        console.log('UserProfile不存在');
        this.setData({ myPosts: [], loadingPosts: false });
        return;
      }

      // 查询用户发布的帖子
      const postsQuery = new AV.Query('ForumPost');
      postsQuery.equalTo('author', userProfile);
      postsQuery.descending('createdAt');
      postsQuery.limit(20);

      const posts = await postsQuery.find();
      
      const formattedPosts = posts.map(post => {
        const data = post.toJSON();
        return {
          id: data.objectId,
          title: data.title || '',
          content: data.content || '',
          images: (data.images || []).map(url => typeof url === 'string' ? url.replace('http://', 'https://') : url),
          likeCount: data.likeCount || 0,
          commentCount: data.commentCount || 0,
          createdAt: this.formatTime(data.createdAt)
        };
      });

      this.setData({ myPosts: formattedPosts });
    } catch (e) {
      console.error('加载我的帖子失败:', e);
      
      // 提供测试数据
      this.setData({
        myPosts: [
          {
            id: 'test_post_1',
            title: '我的第一篇帖子',
            content: '这是我发布的第一篇帖子，用来测试个人中心功能。',
            images: [],
            likeCount: 5,
            commentCount: 2,
            createdAt: new Date().toLocaleString()
          }
        ]
      });
    } finally {
      this.setData({ loadingPosts: false });
    }
  },

  // 格式化时间
  formatTime(timeString) {
    const date = new Date(timeString);
    const now = new Date();
    const diff = now - date;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    
    return date.toLocaleDateString();
  },

  // 切换标签
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });
    
    if (tab === 'posts') {
      this.loadMyPosts();
    } else if (tab === 'likes') {
      this.loadMyLikes();
    } else if (tab === 'favorites') {
      this.loadMyFavorites();
    }
  },

  // 加载我的点赞
  async loadMyLikes() {
    // TODO: 实现点赞列表
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  // 加载我的收藏
  async loadMyFavorites() {
    // TODO: 实现收藏列表
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  // 查看帖子详情
  viewPost(e) {
    const postId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/post-detail/post-detail?id=${postId}`
    });
  },

  // 编辑资料
  editProfile() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  // 私信列表
  goToChat() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  // 设置
  goToSettings() {
    wx.navigateTo({
      url: '/pages/settings/settings'
    });
  },

  // 发布新帖子
  createPost() {
    wx.navigateTo({
      url: '/pages/post/post'
    });
  }
});
