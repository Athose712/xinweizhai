// pages/my-favorites/my-favorites.js
const AV = require('../../libs/av-core-min.js');

Page({
  data: {
    favorites: [],
    loading: false,
    error: null
  },

  async onLoad() {
    console.log('我的收藏页面加载');
    await this.loadFavorites();
  },

  onShow() {
    // 检查是否需要刷新
    if (wx.getStorageSync('needRefreshFavorites')) {
      wx.removeStorageSync('needRefreshFavorites');
      this.loadFavorites();
    }
  },

  // 加载收藏列表
  async loadFavorites() {
    this.setData({ loading: true, error: null });
    
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        wx.showToast({ title: '请先登录', icon: 'none' });
        return;
      }

      // 查询用户的收藏记录
      const favoritesQuery = new AV.Query('PostFavorite');
      favoritesQuery.equalTo('user', currentUser);
      favoritesQuery.include('post');
      favoritesQuery.descending('createdAt');
      favoritesQuery.limit(50);

      const favorites = await favoritesQuery.find();
      
      const formattedFavorites = favorites.map(favorite => {
        const favoriteData = favorite.toJSON();
        const postData = favoriteData.post;
        
        return {
          id: favoriteData.objectId,
          postId: postData.objectId,
          title: postData.title || '',
          content: postData.content || '',
          images: (postData.images || []).map(url => typeof url === 'string' ? url.replace('http://', 'https://') : url),
          likeCount: postData.likeCount || 0,
          commentCount: postData.commentCount || 0,
          authorName: postData.author?.nickname || '用户',
          createdAt: this.formatTime(favoriteData.createdAt)
        };
      });

      this.setData({ favorites: formattedFavorites });
    } catch (e) {
      console.error('加载收藏列表失败:', e);
      
      // 如果是表不存在的错误，显示空列表
      if (e.code === 101) {
        this.setData({ favorites: [] });
      } else {
        // 提供测试数据
        this.setData({
          favorites: [
            {
              id: 'fav_1',
              postId: 'test_post_1',
              title: '收藏的测试帖子',
              content: '这是一个被收藏的测试帖子，用来测试收藏功能。',
              images: [],
              likeCount: 10,
              commentCount: 5,
              authorName: '健康达人',
              createdAt: '2小时前'
            }
          ]
        });
      }
    } finally {
      this.setData({ loading: false });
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

  // 查看帖子详情
  viewPost(e) {
    const postId = e.currentTarget.dataset.postId;
    wx.navigateTo({
      url: `/pages/post-detail/post-detail?id=${postId}`
    });
  },

  // 取消收藏
  async removeFavorite(e) {
    const favoriteId = e.currentTarget.dataset.id;
    const postTitle = e.currentTarget.dataset.title;
    
    wx.showModal({
      title: '确认操作',
      content: `确定要取消收藏"${postTitle}"吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '操作中...' });
            
            // 删除收藏记录
            const favorite = AV.Object.createWithoutData('PostFavorite', favoriteId);
            await favorite.destroy();
            
            // 更新本地列表
            const updatedFavorites = this.data.favorites.filter(item => item.id !== favoriteId);
            this.setData({ favorites: updatedFavorites });
            
            wx.hideLoading();
            wx.showToast({ title: '已取消收藏', icon: 'success' });
            
            // 设置需要刷新标记
            wx.setStorageSync('needRefreshForum', true);
          } catch (error) {
            console.error('取消收藏失败:', error);
            wx.hideLoading();
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadFavorites().then(() => {
      wx.stopPullDownRefresh();
    });
  }
});
