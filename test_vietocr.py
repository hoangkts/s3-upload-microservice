import logging
from loguru import logger
from vietocr.tool.predictor import Predictor
from vietocr.tool.config import Cfg

config = Cfg.load_config_from_name('vgg_transformer')
config['cnn']['pretrained'] = False
config['device'] = 'cpu'
config['predictor']['beamsearch'] = False

try:
    predictor = Predictor(config)
    print("VietOCR Initialized Successfully!")
except Exception as e:
    print(f"Error initializing VietOCR: {e}")
