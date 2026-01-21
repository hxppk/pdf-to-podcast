FROM node:18-slim

# 安装 ffmpeg（用于获取音频时长）
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 复制 package 文件
COPY package*.json ./

# 安装依赖
RUN npm install --production

# 复制源代码
COPY . .

# 创建数据目录
RUN mkdir -p data/uploads data/scripts data/audio

# 暴露端口
EXPOSE 3000

# 启动应用
CMD ["npm", "start"]
