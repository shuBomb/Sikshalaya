import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../services/shared_preferences_service.dart';

class DioClient {
  final Dio _dio;

  static const String _defaultBaseUrl = 'http://168.144.121.95/api';

  DioClient(SharedPreferencesService sharedPrefs)
      : _dio = Dio(BaseOptions(
          baseUrl: const String.fromEnvironment('API_BASE_URL', defaultValue: _defaultBaseUrl),
          connectTimeout: const Duration(seconds: 15),
          receiveTimeout: const Duration(seconds: 15),
        )) {
    _dio.interceptors.add(TokenInterceptor(sharedPrefs));
    _dio.interceptors.add(LoggingInterceptor());
  }

  Dio get dio => _dio;
}

class TokenInterceptor extends Interceptor {
  final SharedPreferencesService _sharedPrefs;

  TokenInterceptor(this._sharedPrefs);

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    // TODO(Backlog): Resolve token based on request path rather than global loginType.
    // e.g., if path.contains('/parent/'), retrieve parent token directly, else fall back to teacher token.
    final token = _sharedPrefs.getToken();
    if (token != null && token.isNotEmpty) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    super.onRequest(options, handler);
  }
}

class LoggingInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    if (kDebugMode) {
      print('--> ${options.method} ${options.uri}');
      print('Headers: ${options.headers}');
      if (options.data != null) {
        print('Body: ${options.data}');
      }
    }
    super.onRequest(options, handler);
  }

  @override
  void onResponse(Response response, ResponseInterceptorHandler handler) {
    if (kDebugMode) {
      print('<-- ${response.statusCode} ${response.requestOptions.method} ${response.requestOptions.uri}');
      print('Response: ${response.data}');
    }
    super.onResponse(response, handler);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    if (kDebugMode) {
      print('<-- ERROR: ${err.message}');
      if (err.response != null) {
        print('Status Code: ${err.response?.statusCode}');
        print('Response Data: ${err.response?.data}');
      }
    }
    super.onError(err, handler);
  }
}
