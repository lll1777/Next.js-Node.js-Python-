import os
import logging
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from app.config import settings, get_config
from app.routes.api_routes import api_bp

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

logger = logging.getLogger(__name__)


def create_app() -> Flask:
    app = Flask(__name__)
    
    app.config.update(get_config())
    
    CORS(app, resources={
        r"/api/*": {
            "origins": "*",
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"]
        }
    })
    
    jwt = JWTManager(app)
    
    @jwt.unauthorized_loader
    def unauthorized_response(callback):
        return jsonify({
            "success": False,
            "message": "未提供认证令牌"
        }), 401
    
    @jwt.invalid_token_loader
    def invalid_token_response(callback):
        return jsonify({
            "success": False,
            "message": "无效的认证令牌"
        }), 401
    
    @jwt.expired_token_loader
    def expired_token_response(jwt_header, jwt_payload):
        return jsonify({
            "success": False,
            "message": "认证令牌已过期"
        }), 401
    
    app.register_blueprint(api_bp, url_prefix='/api')
    
    @app.route('/')
    def index():
        return jsonify({
            "success": True,
            "message": "医疗在线问诊平台 - Python AI Service",
            "version": "1.0.0",
            "endpoints": [
                "/api/health - 健康检查",
                "/api/triage/analyze - 症状分诊分析",
                "/api/medicine/recommend - 药品推荐",
                "/api/medical-records/extract - 病历结构化提取"
            ]
        })
    
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "success": False,
            "message": f"路由不存在: {error}"
        }), 404
    
    @app.errorhandler(500)
    def internal_error(error):
        logger.error(f"服务器内部错误: {error}")
        return jsonify({
            "success": False,
            "message": "服务器内部错误"
        }), 500
    
    @app.errorhandler(Exception)
    def handle_exception(error):
        logger.error(f"未处理的异常: {error}", exc_info=True)
        return jsonify({
            "success": False,
            "message": str(error) if settings.FLASK_DEBUG else "服务器内部错误"
        }), 500
    
    return app


app = create_app()

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5001))
    debug = settings.FLASK_DEBUG
    
    logger.info(f"🚀 启动 Python AI 服务，端口: {port}")
    logger.info(f"📍 调试模式: {debug}")
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=debug
    )
